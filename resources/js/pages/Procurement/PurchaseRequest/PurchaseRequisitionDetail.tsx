import { useEffect, useState, useMemo, useRef } from "react";
import { loadXlsxModule } from "../../../utils/xlsxExport";
import { Icon } from "../../../components/ui/Icon";
import { Button } from "../../../components/ui/Button";
import { Badge } from "../../../components/ui/Badge";
import { Material } from "../../../components/common/CommonCells";
import { docToSlug } from "../../../utils/docSlug";
import { fetchDetail, apiFetch, downloadAuthenticatedFile } from "../../../data/api";
import type { TableRow } from "../../../types";
import { ApprovalActionBar } from "../../../components/approval/ApprovalActionBar";
import { ApprovalTimeline } from "../../../components/approval/ApprovalTimeline";
import { ApprovalStatusBadge } from "../../../components/approval/ApprovalStatusBadge";
import {
  deriveApprovalState,
  fetchDocumentApprovalHistory,
  isPrItemClosed,
  recordDocumentActivity,
  togglePrItemClosing,
} from "../../../services/approvalApi";
import { normalizeApprovalStatus, type DocumentApprovalState } from "../../../types/approval";
import { useAuthPermission } from "../../../context/AuthPermissionContext";
import { useNotification } from "../../../context/NotificationContext";
import { useTheme } from "../../../context/ThemeContext";
import { KwtPrintModal, KwtPrintTemplatePr } from "../../../components/print";
import { PurchaseRequisitionDefaultDetail } from "../../../themes/default/pages/PurchaseRequisitionDefaultDetail";
import { LoadingBuffer } from "../../../components/ui/LoadingBuffer";

interface PurchaseRequisitionDetailProps {
  code: string;
  isInternalView?: boolean;
  onBack: () => void;
  onNavigateDetail?: (type: "pr" | "po" | "report" | "warehouse", code: string) => void;
}

export function PurchaseRequisitionDetail({
  code,
  isInternalView = false,
  onBack,
  onNavigateDetail,
}: PurchaseRequisitionDetailProps) {
  const [row, setRow] = useState<TableRow>(() => {
    if (typeof document !== "undefined") {
      const rootEl = document.getElementById("root");
      if (rootEl?.dataset?.initialJson) {
        try {
          const parsed = JSON.parse(rootEl.dataset.initialJson);
          if (parsed?.item) {
            const parsedNum = String(parsed.item._rawNumber || parsed.item.prNumber || "").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
            const targetCode = String(code || "").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
            if (!targetCode || parsedNum === targetCode) {
              return parsed.item;
            }
          }
        } catch (_) { }
      }
    }
    const cleanDoc = code ? code.replace(/-/g, "/") : "PR";
    return {
      _id: `pr-${code}`,
      _type: "pr",
      prNumber: cleanDoc,
      _rawNumber: cleanDoc,
      status: "Waiting for Approve 1",
      _rawStatus: "Waiting for Approve 1",
      date: "-",
      dueDate: "-",
      deptRequest: "Loading...",
      section: "-",
      remark: "-",
      createdBy: "-",
      totalQuantity: "-",
      items: [],
      _items: [],
    } as TableRow;
  });

  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(
    () => row.deptRequest === "Loading..."
  );

  useEffect(() => {
    let isMounted = true;
    setIsLoadingDetail(true);
    fetchDetail(isInternalView ? "pr-internal" : "pr", code)
      .then((item) => {
        if (isMounted && item) {
          setRow(item);
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingDetail(false);
      });
    return () => {
      isMounted = false;
    };
  }, [code]);

  const docNumber = typeof row._rawNumber === "string" && row._rawNumber
    ? row._rawNumber
    : typeof row.prNumber === "string" && row.prNumber
      ? row.prNumber
      : typeof code === "string"
        ? code.replace(/-/g, "/")
        : "PR";
  const rawStatus = row._rawStatus || row.status || "Waiting for Approve 1";
  const reqDate = row._rawDate || row.date || "-";
  const dueDate = row._rawDueDate || row.dueDate || "-";
  const dept = String(row._rawDept || row.deptRequest || "-");
  const sectionName = String(row.section || row._rawSection || "-");
  const remark = row._rawRemark || row.remark || "-";
  const createdBy = row._rawCreatedBy || row.createdBy || "-";
  const totalQty = String(row._totalQty || row.totalQuantity || "-");

  const items: any[] = (row._items && row._items.length > 0)
    ? row._items
    : (row.items && Array.isArray(row.items) && row.items.length > 0)
      ? row.items
      : [];

  const poNumbersList = useMemo(() => {
    const list: string[] = [];
    if (row.poNumbers && Array.isArray(row.poNumbers)) {
      row.poNumbers.forEach((p: string) => {
        if (p && p !== "—" && !list.includes(p)) list.push(p);
      });
    }
    const rawPoStr = String(row._rawPo || row.poNumber || row.po_number || "");
    if (rawPoStr && rawPoStr !== "—") {
      rawPoStr.split(",").forEach((p) => {
        const trimmed = p.trim();
        if (trimmed && trimmed !== "—" && !list.includes(trimmed)) list.push(trimmed);
      });
    }
    if (items && Array.isArray(items)) {
      items.forEach((it: any) => {
        const itPo = it.poNumber || it.po_number || it._rawPo;
        if (itPo && itPo !== "—") {
          String(itPo).split(",").forEach((p) => {
            const trimmed = p.trim();
            if (trimmed && trimmed !== "—" && !list.includes(trimmed)) list.push(trimmed);
          });
        }
      });
    }
    return list;
  }, [row.poNumbers, row._rawPo, row.poNumber, row.po_number, items]);

  const backendNormalizedStatus = normalizeApprovalStatus(rawStatus);

  const [approvalState, setApprovalState] = useState<DocumentApprovalState>(() =>
    deriveApprovalState(backendNormalizedStatus)
  );

  useEffect(() => {
    const app1 = Array.isArray(row.approvals)
      ? row.approvals.find((a: any) => (a.tier === 1 || a.approval_ke == 1) && (a.status === 1 || a.status === "Approved"))
      : null;
    const app2 = Array.isArray(row.approvals)
      ? row.approvals.find((a: any) => (a.tier === 2 || a.approval_ke == 2) && (a.status === 1 || a.status === "Approved"))
      : null;

    setApprovalState((prev) => ({
      ...prev,
      status: backendNormalizedStatus,
      currentTier: deriveApprovalState(backendNormalizedStatus).currentTier,
      approved1By: (row as any).approved1_by || app1?.user || undefined,
      approved1At: (row as any).approved1_at || app1?.date || undefined,
      approved2By: (row as any).approved2_by || app2?.user || undefined,
      approved2At: (row as any).approved2_at || app2?.date || undefined,
    }));
  }, [docNumber, rawStatus, backendNormalizedStatus, row.approvals]);

  useEffect(() => {
    if (!row.id) return;
    let active = true;
    fetchDocumentApprovalHistory("purchase_requisition", String(row.id)).then((history) => {
      if (active) setApprovalState((prev) => ({ ...prev, history }));
    });
    return () => {
      active = false;
    };
  }, [row.id]);

  const { currentUser } = useAuthPermission();
  const { isDefaultTheme } = useTheme();
  const [closedMapVersion, setClosedMapVersion] = useState(0);

  const isApproved =
    approvalState.status === "APPROVED" ||
    approvalState.status === "ORDERED" ||
    approvalState.status === "OUTSTANDING" ||
    Boolean(approvalState.approved2By) ||
    (row as any).is_approved === true ||
    (Array.isArray(row.approvals) &&
      row.approvals.some(
        (a: any) => (a.tier === 2 || a.approval_ke == 2) && (a.status === 1 || a.status === "Approved")
      ));

  const rawRemark = String(row._rawRemark || row.remark || "");
  const isInternalDoc =
    Boolean(isInternalView) ||
    Boolean((row as any).is_internal) ||
    String((row as any).pr_category || "").toUpperCase() === "INTERNAL" ||
    docNumber.toUpperCase().includes("/PRI-");
  const rawType = String(
    isInternalDoc
      ? "Internal"
      : (row as any).prType ||
        (row as any).type ||
        (row as any).purchaseType ||
        (row as any).requisitionType ||
        (rawRemark.toUpperCase().includes("LANGSUNG") || rawRemark.toUpperCase().includes("INTERNAL") || docNumber.includes("/INT/")
          ? "Internal"
          : "Eksternal")
  );
  const defaultVariant: "internal" | "eksternal" = isInternalDoc || rawType.toLowerCase().includes("internal")
    ? "internal"
    : "eksternal";

  const [printVariant, setPrintVariant] = useState<"internal" | "eksternal">(defaultVariant);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  useEffect(() => {
    setPrintVariant(defaultVariant);
  }, [defaultVariant]);

  const handlePrintPdf = () => {
    setIsPrintModalOpen(true);
  };

  const handleExecutePrint = async () => {
    const newHistory = await recordDocumentActivity({
      module: "purchase_requisition",
      documentId: row.id ? String(row.id) : docNumber,
      documentNumber: docNumber,
      action: "printed",
      userId: currentUser?.id,
      userName: currentUser?.name,
      userRole: currentUser?.role,
      note: `Printed Purchase Requisition ${docNumber} (${printVariant === "internal" ? "KWT-PPIC-001 Internal" : "KWT-PPIC-002 Eksternal"})`,
    });
    setApprovalState((prev) => ({ ...prev, history: newHistory }));
  };

  const handleRecordRevision = async () => {
    const newHistory = await recordDocumentActivity({
      module: "purchase_requisition",
      documentId: row.id ? String(row.id) : docNumber,
      documentNumber: docNumber,
      action: "revised",
      userId: currentUser?.id,
      userName: currentUser?.name,
      userRole: currentUser?.role,
      note: `Revised Purchase Requisition ${docNumber}`,
    });
    setApprovalState((prev) => ({ ...prev, history: newHistory }));
  };

  const handleToggleItemClosing = async (it: any, idx: number) => {
    const nextClosed = !isPrItemClosed(docNumber, it, idx);

    try {
      const { history } = await togglePrItemClosing({
        prNumber: docNumber,
        prId: row.id || docNumber.replace(/[\/\\]/g, "-"),
        item: it,
        index: idx,
        close: nextClosed,
      });

      const updateItem = (itemRow: any, i: number) => {
        if ((it.id && itemRow.id === it.id) || (!it.id && i === idx)) {
          return {
            ...itemRow,
            is_closed: nextClosed,
            isClosed: nextClosed,
            closing_status: nextClosed ? "Closing" : "Open",
          };
        }
        return itemRow;
      };

      setRow((prev: any) => ({
        ...prev,
        items: (prev.items || []).map(updateItem),
        _items: (prev._items || []).map(updateItem),
      }));
      setApprovalState((prev) => ({ ...prev, history }));
      setClosedMapVersion((v) => v + 1);

      // Refresh the document so the computed PR status comes from the database
      const fresh = await fetchDetail(isInternalView ? "pr-internal" : "pr", row.id ? String(row.id) : code);
      if (fresh) setRow(fresh);
    } catch (err: any) {
      notifyError("PR Item Closing Failed", err?.message || "Failed to update the PR item closing status.");
    }
  };

  // Build comprehensive Transaction Activity & History Log (UI-04)
  const activityLogEntries = (() => {
    const dynamicEntries = (approvalState.history || []).map((entry) => {
      let actionLabel = "Activity Recorded";
      let statusLabel = "Logged";
      let tone: "green" | "blue" | "orange" | "red" | "purple" | "gray" = "gray";

      if (entry.action === "approved") {
        actionLabel = `Approve ${entry.tier || 1} Purchase Requisition`;
        statusLabel = `Approve ${entry.tier || 1}`;
        tone = "green";
      } else if (entry.action === "unapproved") {
        actionLabel = `UnApprove ${entry.tier || 1} Purchase Requisition`;
        statusLabel = "UnApproved";
        tone = "orange";
      } else if (entry.action === "rejected") {
        actionLabel = `Rejected at Stage ${entry.tier || 1}${entry.note ? ` (${entry.note})` : ""}`;
        statusLabel = "Rejected";
        tone = "red";
      } else if (entry.action === "revised") {
        actionLabel = entry.note || "Revised Purchase Requisition Document";
        statusLabel = "Revised";
        tone = "blue";
      } else if (entry.action === "printed") {
        actionLabel = entry.note || "Printed Purchase Requisition PDF";
        statusLabel = "Printed";
        tone = "purple";
      } else if (entry.action === "closed_item") {
        actionLabel = entry.note || "Closed PR Line Item";
        statusLabel = "Closing";
        tone = "red";
      } else if (entry.action === "unclosed_item") {
        actionLabel = entry.note || "Unclosed PR Line Item";
        statusLabel = "Unclosing";
        tone = "green";
      } else if (entry.action === "created") {
        actionLabel = entry.note || "Created Purchase Requisition";
        statusLabel = "Created";
        tone = "blue";
      }

      return {
        id: entry.id,
        actor: entry.userName || entry.actedByName || "User",
        role: entry.userRole || entry.actedByRole || "Procurement",
        action: actionLabel,
        timestamp: entry.timestamp,
        statusLabel,
        tone,
      };
    });

    const hasApprove1Entry = dynamicEntries.some((e) => e.action.includes("Approve 1"));
    const hasApprove2Entry = dynamicEntries.some((e) => e.action.includes("Approve 2"));
    const hasCreateEntry = dynamicEntries.some((e) => e.statusLabel === "Created");

    const baselineEntries: typeof dynamicEntries = [];

    if (!hasApprove2Entry && approvalState.approved2By) {
      baselineEntries.push({
        id: "base-app2",
        actor: approvalState.approved2By,
        role: "Approver Stage 2",
        action: "Approve 2 Purchase Requisition",
        timestamp: approvalState.approved2At || "-",
        statusLabel: "Approve 2",
        tone: "green",
      });
    }

    if (!hasApprove1Entry && approvalState.approved1By) {
      baselineEntries.push({
        id: "base-app1",
        actor: approvalState.approved1By,
        role: "Approver Stage 1",
        action: "Approve 1 Purchase Requisition",
        timestamp: approvalState.approved1At || "-",
        statusLabel: "Approve 1",
        tone: "green",
      });
    }

    if (!hasCreateEntry && createdBy !== "-") {
      baselineEntries.push({
        id: "base-create",
        actor: String(createdBy),
        role: dept !== "-" ? dept : "-",
        action: "Created Purchase Requisition Document",
        timestamp: String((row as any).createdAt || (row as any).created_at || reqDate),
        statusLabel: "Created",
        tone: "gray",
      });
    }

    return [...dynamicEntries, ...baselineEntries];
  })();

  const handleExportDetailXLSX = async () => {
    const wsData = [
      ["PURCHASE REQUISITION SPECIFICATION", ""],
      ["Document Number", docNumber],
      ["Status", approvalState.status.replace(/_/g, " ")],
      ["Requested By", createdBy],
      ["Department", dept],
      ["Requisition Date", reqDate],
      ["Target Due Date", dueDate],
      ["Total Items / Quantity", totalQty],
      ["Remark / Purpose", remark],
      [],
      ["REQUESTED MATERIAL ITEMS"],
      ["No", "Material Item Code", "Material Item Name", "Facility Type", "Quantity", "Unit", "Due Date", "Job Number", "Department", "Purpose / Remark"],
      ...items.map((it, idx) => [
        idx + 1,
        it.itemCode || "-",
        it.item || it.itemName || "-",
        it.facility || "-",
        parseFloat(String(it.quantity).replace(/[^0-9.]/g, "") || "1") || 1,
        it.unit || "-",
        it.dueDate || dueDate,
        it.jobNumber || "-",
        dept,
        it.remark || remark,
      ]),
      [],
      ["APPROVAL WORKFLOW AUDIT TRAIL"],
      ["Stage", "Approver / Role", "Decision", "Timestamp"],
      ["Stage 1 (Department Lead)", approvalState.approved1By || "-", approvalState.approved1By || approvalState.status === "WAITING_APPROVE_2" || approvalState.status === "APPROVED" ? "Approved" : "Pending", approvalState.approved1At || reqDate],
      ["Stage 2 (Director / Final)", approvalState.approved2By || "-", approvalState.status === "APPROVED" ? "Approved" : "Pending", approvalState.approved2At || "-"]
    ];

    const XLSX = await loadXlsxModule();
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    ws["!cols"] = [
      { wch: 8 },
      { wch: 25 },
      { wch: 30 },
      { wch: 20 },
      { wch: 14 },
      { wch: 10 },
      { wch: 15 },
      { wch: 15 },
      { wch: 22 },
      { wch: 35 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "PR Detail");
    const safeDoc = docNumber.replace(/[\/\\?%*:|"<>]/g, "_");
    XLSX.writeFile(wb, `PR_${safeDoc}.xlsx`);
  };

  const { notifySuccess, notifyError } = useNotification();
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);

  const handleDownloadAttachment = async () => {
    if (!row.attachment_url && !row.attachment_file) {
      notifyError(
        "No Attachment Available",
        "No attachment file has been uploaded for this Purchase Requisition yet."
      );
      return;
    }

    const endpointPrefix = isInternalView ? "/api/procurement/pr-internal" : "/api/procurement/pr";
    const fallbackId = row.id ? String(row.id) : docNumber;
    const rawUrl = row.attachment_url ? String(row.attachment_url) : "";
    const targetUrl =
      rawUrl && !rawUrl.includes("/storage/")
        ? rawUrl
        : `${endpointPrefix}/${encodeURIComponent(fallbackId)}/attachment`;

    try {
      await downloadAuthenticatedFile(
        targetUrl,
        row.attachment_file ? String(row.attachment_file) : undefined
      );
    } catch (err) {
      notifyError("Download Attachment Failed", err);
    }
  };

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      notifyError("Upload Failed", "Attachment exceeds maximum allowed size of 2MB.");
      return;
    }
    const ext = "." + (file.name.split(".").pop() || "").toLowerCase();
    const validExtensions = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".jpg", ".jpeg", ".png"];
    if (!validExtensions.includes(ext)) {
      notifyError(
        "Invalid File Format",
        "Allowed formats: PDF, DOC, DOCX, XLS, XLSX, JPG, PNG."
      );
      return;
    }

    setIsUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append("attachment_file", file);
      const targetId = row.id ? String(row.id) : docNumber;
      const endpointPrefix = isInternalView ? "/api/procurement/pr-internal" : "/api/procurement/pr";
      const res = await apiFetch(
        `${endpointPrefix}/${encodeURIComponent(targetId)}/attachment`,
        {
          method: "POST",
          body: formData,
        }
      );
      const data = await res.json().catch(() => ({} as any));
      if (!res.ok) {
        throw new Error(data?.message || `Failed to upload attachment (HTTP ${res.status}).`);
      }

      setRow((prev) => ({
        ...prev,
        attachment_file: data.attachment_file || file.name,
        attachment_url:
          data.attachment_url ||
          `${endpointPrefix}/${encodeURIComponent(targetId)}/attachment`,
      }));
      notifySuccess("Attachment Uploaded", "Technical specification attachment updated.");
    } catch (err) {
      notifyError("Upload Attachment Failed", err);
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  if (isLoadingDetail && row.deptRequest === "Loading...") {
    return (
      <div className="full-page-detail">
        <LoadingBuffer
          variant="panel"
          label="Loading Purchase Requisition Details..."
          sublabel="Fetching requisition header and requested material items..."
          skeletonRows={4}
        />
      </div>
    );
  }

  return (
    <>
      {isLoadingDetail && (
        <LoadingBuffer
          variant="inline"
          label="Synchronizing latest Purchase Requisition details..."
        />
      )}
      {isDefaultTheme ? (
        <PurchaseRequisitionDefaultDetail
          row={row}
          docNumber={docNumber}
          reqDate={reqDate}
          dueDate={dueDate}
          dept={dept}
          sectionName={sectionName}
          remark={remark}
          createdBy={createdBy}
          totalQty={totalQty}
          items={items}
          poNumbersList={poNumbersList}
          approvalState={approvalState}
          setApprovalState={setApprovalState}
          onStateStatusSync={(nextStatus) =>
            setRow((prev) => ({ ...prev, _rawStatus: nextStatus, status: nextStatus }))
          }
          onResubmitRevision={handleRecordRevision}
          onBack={onBack}
          onNavigateDetail={onNavigateDetail}
          onPrintPdf={handlePrintPdf}
          onExportXlsx={handleExportDetailXLSX}
          onDownloadAttachment={handleDownloadAttachment}
          onToggleItemClosing={handleToggleItemClosing}
          activityLogEntries={activityLogEntries}
        />
      ) : (
        <div className="full-page-detail">
          {/* Detail Navigation & Action Bar */}
          <div className="detail-top-bar">
            <div className="detail-top-bar__left">
              <div className="detail-breadcrumb-trail">
                <a onClick={onBack}>Procurement</a>
                <span>/</span>
                <a onClick={onBack}>{isInternalView ? "PR Internal" : "Purchase Requisition"}</a>
                <span>/</span>
                <span className="current">{docNumber}</span>
              </div>
            </div>

            <div className="detail-top-bar__right">
              <Badge tone="purple">{dept}</Badge>
              <Button variant="secondary" onClick={handlePrintPdf}>
                Print PDF
              </Button>
              <Button variant="excel" onClick={handleExportDetailXLSX}>Export XLSX</Button>
            </div>
          </div>

          {/* Main Document Header Card */}
          <div className="detail-header-card">
            <div className="detail-header-card__info">
              <span className="detail-header-card__eyebrow">REQUISITION SPECIFICATION</span>
              <div className="detail-header-card__title-row">
                <h2 className="detail-header-card__title">{docNumber}</h2>
                <ApprovalStatusBadge status={approvalState.status} />
                <Badge tone={isInternalDoc || rawType.toLowerCase().includes("internal") ? "blue" : "purple"}>
                  {isInternalDoc ? "PR Internal" : rawType.toLowerCase().includes("internal") ? "Internal" : "Eksternal"}
                </Badge>
              </div>
              <span className="detail-header-card__meta">
                Requested by <strong>{createdBy}</strong> · Department: <strong>{dept}</strong> · Required before <strong>{dueDate}</strong>
              </span>
            </div>

            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <Button variant="secondary" onClick={handleDownloadAttachment}>
                Download Attachments
              </Button>
            </div>
          </div>

          {/* Dynamic Two-Stage Approval Action Bar */}
          <div className="panel" style={{ padding: "14px 20px", marginBottom: "16px" }}>
            <ApprovalActionBar
              module="purchase_requisition"
              documentId={row.id ? String(row.id) : docNumber}
              documentNumber={docNumber}
              state={approvalState}
              onResubmitClick={handleRecordRevision}
              onStateChange={(newState) => {
                setApprovalState(newState);
                setRow((prev) => ({ ...prev, _rawStatus: newState.status, status: newState.status }));
              }}
            />
          </div>

          {/* 4-Column Hero KPI Summary Grid */}
          <div className="detail-kpi-grid detail-kpi-grid--4">
            <div className="detail-kpi-card">
              <span>DEPARTMENT & SECTION</span>
              <strong>{dept}</strong>
              <small>{sectionName}</small>
            </div>

            <div className="detail-kpi-card">
              <span>REQUISITION DATES</span>
              <strong>{reqDate}</strong>
              <small>Required Target: {dueDate}</small>
            </div>

            <div className="detail-kpi-card">
              <span>TOTAL ITEMS & QUANTITY</span>
              <strong>{totalQty}</strong>
              <small>{items.length || 1} Material Item Record{items.length !== 1 ? "s" : ""} Requested</small>
            </div>

            <div className="detail-kpi-card">
              <span>AUTHORIZATION STAGE</span>
              <strong>{approvalState.status.replace(/_/g, " ")}</strong>
              <small>
                {isApproved || approvalState.approved2By
                  ? `Approved by ${approvalState.approved2By || "-"}`
                  : approvalState.status === "WAITING_APPROVE_2" || approvalState.approved1By
                    ? `Verified by Stage 1: ${approvalState.approved1By || "-"}`
                    : approvalState.status === "REJECTED"
                      ? `Rejected by ${approvalState.rejectedBy || "-"}`
                      : "Awaiting Stage 1 verification"}
              </small>
            </div>
          </div>

          {/* Document Relationship Workflow Pipeline */}
          <div className="detail-pipeline">
            <div className={`pipeline-node ${isApproved ? "complete" : "current"}`}>
              <div className="pipeline-node__icon">
                <Icon name="file" size={16} />
              </div>
              <div className="pipeline-node__text">
                <span>{isInternalDoc ? "Step 1 · PR Internal" : "Step 1 · Purchase Requisition"}</span>
                <strong>{docNumber}</strong>
              </div>
            </div>

            <Icon name="arrowRight" size={16} className="pipeline-arrow" />

            {(() => {
              const hasActiveItems = items.some((it, idx) => !isPrItemClosed(docNumber, it, idx));
              const isAllClosed = items.length > 0 && !hasActiveItems;

              if (isInternalDoc) {
                const canConvertToStandardPr = isApproved && hasActiveItems && status !== "Closing";
                return (
                  <div
                    className={`pipeline-node ${canConvertToStandardPr ? "current" : ""}`}
                    style={{
                      cursor: canConvertToStandardPr ? "pointer" : "not-allowed",
                      opacity: canConvertToStandardPr ? 1 : 0.5,
                    }}
                    onClick={() => {
                      if (canConvertToStandardPr && onNavigateDetail) {
                        onNavigateDetail("pr-create" as any, docNumber);
                      }
                    }}
                    title={
                      isAllClosed
                        ? "All items in this PR Internal are closed"
                        : !isApproved
                          ? "Locked: Requires 2x Approval on PR Internal before creating Standard PR"
                          : "Ready for Standard PR creation (all POs must go through Standard PR)"
                    }
                  >
                    <div className="pipeline-node__icon">
                      <Icon name="file" size={16} />
                    </div>
                    <div className="pipeline-node__text">
                      <span>Step 2 · Purchase Requisition (PR)</span>
                      <strong>
                        {isAllClosed
                          ? "PR Internal Closing (All Items Closed)"
                          : canConvertToStandardPr
                            ? "Ready for PR Conversion"
                            : "Pending PR Internal Approval"}
                      </strong>
                    </div>
                  </div>
                );
              }

              const canConvertToPo = isApproved && hasActiveItems && status !== "Closing";

              return (
                <div
                  className={`pipeline-node ${poNumbersList.length > 0 ? "active" : canConvertToPo ? "current" : ""}`}
                  style={{
                    cursor: poNumbersList.length > 0 || canConvertToPo ? "pointer" : "not-allowed",
                    opacity: poNumbersList.length > 0 || canConvertToPo ? 1 : 0.5,
                  }}
                  onClick={() => {
                    if (poNumbersList.length === 1 && onNavigateDetail) {
                      onNavigateDetail("po", docToSlug(poNumbersList[0]));
                    } else if (poNumbersList.length === 0 && canConvertToPo && onNavigateDetail) {
                      onNavigateDetail("po-create" as any, docNumber);
                    }
                  }}
                  title={
                    poNumbersList.length > 0
                      ? `View Purchase Order (${poNumbersList.join(", ")})`
                      : isAllClosed
                        ? "All items in this PR are closed (cannot convert to PO)"
                        : !isApproved
                          ? "Locked: Requires Stage 2 Director Approval"
                          : "Proceed to Create Purchase Order from this PR"
                  }
                >
                  <div className="pipeline-node__icon">
                    <Icon name="archive" size={16} />
                  </div>
                  <div className="pipeline-node__text">
                    <span>Step 2 · Purchase Order</span>
                    <strong>
                      {poNumbersList.length > 0 ? (
                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px" }}>
                          {poNumbersList.map((po: string, idx: number) => (
                            <span
                              key={idx}
                              style={{
                                textDecoration: "underline",
                                cursor: "pointer",
                                color: "var(--blue-700, #1d4ed8)",
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onNavigateDetail) onNavigateDetail("po", docToSlug(po));
                              }}
                              title={`Open Purchase Order ${po}`}
                            >
                              {po}{idx < poNumbersList.length - 1 ? "," : ""}
                            </span>
                          ))}
                          {canConvertToPo && (
                            <span
                              style={{
                                fontSize: "10px",
                                padding: "1px 6px",
                                borderRadius: "4px",
                                background: "var(--blue-50, #eff6ff)",
                                color: "var(--blue-700, #1d4ed8)",
                                cursor: "pointer",
                                border: "1px solid var(--blue-200, #bfdbfe)",
                                marginLeft: "4px",
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onNavigateDetail) onNavigateDetail("po-create" as any, docNumber);
                              }}
                              title="Create another PO from remaining items"
                            >
                              + New PO
                            </span>
                          )}
                        </div>
                      ) : isAllClosed ? (
                        "PR Closing (All Items Closed)"
                      ) : canConvertToPo ? (
                        "Ready for PO Conversion"
                      ) : (
                        "Pending PR Approval"
                      )}
                    </strong>
                  </div>
                </div>
              );
            })()}

            <Icon name="arrowRight" size={16} className="pipeline-arrow" />

            <div
              className={`pipeline-node ${!isInternalDoc && poNumbersList.length > 0 ? "active" : ""}`}
              style={{ opacity: !isInternalDoc && poNumbersList.length > 0 ? 1 : 0.5 }}
              title={
                isInternalDoc
                  ? "Purchase Order is created from Standard PR after PR Internal approval"
                  : poNumbersList.length > 0
                    ? "Track fulfillment in Purchase Order / Warehouse"
                    : "Inbound Warehouse Gate Receiving"
              }
            >
              <div className="pipeline-node__icon">
                <Icon name="box" size={16} />
              </div>
              <div className="pipeline-node__text">
                <span>{isInternalDoc ? "Step 3 · Purchase Order" : "Step 3 · Receive Material"}</span>
                <strong>
                  {isInternalDoc
                    ? "Via Standard PR Gate"
                    : poNumbersList.length > 0
                      ? "Track in PO / Warehouse"
                      : "Pending Fulfillment"}
                </strong>
              </div>
            </div>
          </div>

          {/* Full-Width Requisition Items Table */}
          <div className="detail-table-card">
            <div className="detail-table-card__header">
              <div className="detail-table-card__title">
                <Icon name="list" size={16} />
                <span>Requested Material Items ({items.length})</span>
              </div>
              <span style={{ fontSize: "11.5px", color: "var(--muted)" }}>
                Document Reference: <strong style={{ color: "var(--ink)" }}>{docNumber}</strong>
              </span>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table className="detail-data-table">
                <thead>
                  <tr>
                    <th style={{ width: "36px", textAlign: "center" }}>No</th>
                    <th style={{ minWidth: "150px" }}>Material Item</th>
                    <th style={{ width: "95px" }}>Facility Type</th>
                    <th style={{ width: "75px", textAlign: "right" }}>Quantity</th>
                    <th style={{ width: "45px" }}>Unit</th>
                    <th style={{ width: "85px" }}>Due Date</th>
                    <th style={{ width: "75px" }}>Job Number</th>
                    <th style={{ width: "85px" }}>Department</th>
                    <th style={{ minWidth: "125px" }}>PO Reference</th>
                    <th style={{ minWidth: "120px" }}>Purpose / Remark</th>
                    <th style={{ width: "105px", textAlign: "center" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {items.length > 0 ? (
                    items.map((it: any, idx: number) => {
                      const qtyStr = it.quantity ? String(it.quantity) : "1.0000";
                      const qtyOnly = parseFloat(qtyStr.replace(/[^0-9.]/g, "") || "1").toFixed(4);
                      const unitStr = it.unit || qtyStr.replace(/[0-9.\s]/g, "") || "-";
                      const itFacility = /non/i.test(String(it.facility || it.facility_status || "")) ? "NON FASILITAS" : "FASILITAS";
                      // UI-05: Check Closing status (closedMapVersion triggers re-evaluation)
                      const isClosed = closedMapVersion >= 0 && isPrItemClosed(docNumber, it, idx);
                      return (
                        <tr
                          key={idx}
                          style={{
                            background: isClosed ? "rgba(239, 68, 68, 0.04)" : undefined,
                          }}
                        >
                          <td style={{ textAlign: "center", fontWeight: 700, color: "var(--muted)" }}>{idx + 1}</td>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <Material name={it.item || it.itemName || "-"} code={it.itemCode || "-"} />
                              <Badge
                                tone={
                                  it.is_production === false ||
                                  String(it.usage_type || "").toUpperCase() === "NON_PRODUCTION"
                                    ? "orange"
                                    : "blue"
                                }
                              >
                                {it.is_production === false ||
                                String(it.usage_type || "").toUpperCase() === "NON_PRODUCTION"
                                  ? "Non-Production"
                                  : "Production"}
                              </Badge>
                              {isClosed && (
                                <Badge tone="red" style={{ fontSize: "10.5px", padding: "1px 7px" }}>
                                  Closing
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td>
                            <Badge tone={itFacility === "NON FASILITAS" ? "gray" : "purple"}>{itFacility}</Badge>
                          </td>
                          <td style={{ textAlign: "right", fontFamily: "ui-monospace, monospace", fontWeight: 700 }}>
                            {qtyOnly}
                          </td>
                          <td style={{ fontWeight: 600 }}>{unitStr}</td>
                          <td>{it.dueDate || dueDate}</td>
                          <td>{it.jobNumber || "—"}</td>
                          <td><strong style={{ color: "var(--ink)" }}>{dept}</strong></td>
                          <td>
                            {(() => {
                              const itemPoStr = it.poNumber || it.po_number;
                              if (!itemPoStr || itemPoStr === "—") {
                                return <span style={{ color: "var(--muted)" }}>—</span>;
                              }
                              const pos = String(itemPoStr).split(",").map((p) => p.trim()).filter(Boolean);
                              return (
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                                  {pos.map((po, pIdx) => (
                                    <strong
                                      key={pIdx}
                                      className="cell-code"
                                      style={{
                                        color: "var(--blue-700, #1d4ed8)",
                                        textDecoration: "underline",
                                        cursor: "pointer",
                                        fontSize: "11px",
                                      }}
                                      title={`Open Purchase Order ${po}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (onNavigateDetail) onNavigateDetail("po", docToSlug(po));
                                      }}
                                    >
                                      {po}{pIdx < pos.length - 1 ? "," : ""}
                                    </strong>
                                  ))}
                                </div>
                              );
                            })()}
                          </td>
                          <td style={{ fontSize: "11px", color: "var(--ink-soft)" }}>
                            {it.remark || remark}
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <button
                              type="button"
                              onClick={() => handleToggleItemClosing(it, idx)}
                              style={{
                                padding: "4px 10px",
                                fontSize: "11px",
                                fontWeight: 600,
                                borderRadius: "6px",
                                cursor: "pointer",
                                border: isClosed
                                  ? "1px solid rgba(16, 185, 129, 0.35)"
                                  : "1px solid rgba(239, 68, 68, 0.35)",
                                background: isClosed
                                  ? "rgba(16, 185, 129, 0.1)"
                                  : "rgba(239, 68, 68, 0.08)",
                                color: isClosed ? "#047857" : "#b91c1c",
                              }}
                              title={
                                isClosed
                                  ? "Unclosing: Reactivate item so it can be forwarded to Purchase Order"
                                  : "Closing: Close item so it is excluded from Purchase Order"
                              }
                            >
                              {isClosed ? "Unclosing" : "Closing"}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={11} style={{ textAlign: "center", padding: "16px", color: "var(--muted)" }}>
                        No requisition line items found.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr style={{ background: "#f8fafc", fontWeight: 700 }}>
                    <td colSpan={3} style={{ textAlign: "right", padding: "8px 10px" }}>
                      Total Requested Quantity:
                    </td>
                    <td style={{ textAlign: "right", padding: "8px 10px", fontFamily: "ui-monospace, monospace" }}>
                      {items.reduce((sum: number, it: any) => sum + (parseFloat(String(it.quantity).replace(/[^0-9.]/g, "")) || 0), 0).toFixed(4)}
                    </td>
                    <td style={{ padding: "8px 10px" }}>{items[0]?.unit || "-"}</td>
                    <td colSpan={6} style={{ padding: "8px 10px", color: "var(--muted)", fontSize: "11px" }}>
                      {items.filter((it, idx) => !isPrItemClosed(docNumber, it, idx)).length} active ·{" "}
                      {items.filter((it, idx) => isPrItemClosed(docNumber, it, idx)).length} closing
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Full-Width Stacked Content Cards */}
          <div className="detail-lower-grid">
            {/* Top Card: Requisition Purpose & Document Attachments (Full Width) */}
            <div className="detail-section-card">
              <div className="detail-section-card__header">
                <strong>Requisition Purpose & Documentation</strong>
                <span>Internal Procurement Notes</span>
              </div>
              <div className="detail-section-card__body">
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "16px" }}>
                  <div>
                    <span style={{ fontSize: "10.5px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                      PR Note & Internal Reference
                    </span>
                    <div
                      style={{
                        background: "var(--canvas)",
                        padding: "12px 16px",
                        borderRadius: "var(--radius-sm)",
                        fontSize: "12px",
                        color: "var(--ink)",
                        marginTop: "6px",
                        border: "1px solid var(--line)",
                        lineHeight: "1.45",
                      }}
                    >
                      <strong>{remark}</strong>
                      <p style={{ margin: "4px 0 0", color: "var(--ink-soft)", fontSize: "11.5px" }}>
                        Requisition submitted for mandatory personnel safety compliance. Approved for procurement processing under standard HSE consumable quota.
                      </p>
                    </div>
                  </div>

                  <div>
                    <span style={{ fontSize: "10.5px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                      Attached Technical Specifications
                    </span>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        background: "var(--canvas)",
                        padding: "10px 14px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--line)",
                        marginTop: "6px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <Icon name="file" size={16} />
                        <div>
                          <strong style={{ fontSize: "12px" }}>{row.attachment_file || "No attachment uploaded"}</strong>
                          {row.attachment_file && (
                            <small style={{ display: "block", color: "var(--muted)", fontSize: "10.5px" }}>
                              Uploaded by {createdBy !== "-" ? createdBy : "—"}
                            </small>
                          )}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <input
                          ref={attachmentInputRef}
                          type="file"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                          className="master-hidden-input"
                          onChange={handleUploadAttachment}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isUploadingAttachment}
                          onClick={() => attachmentInputRef.current?.click()}
                        >
                          {isUploadingAttachment
                            ? "Uploading..."
                            : row.attachment_file
                              ? "Replace File"
                              : "Upload File"}
                        </Button>
                        {(row.attachment_file || row.attachment_url) && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={handleDownloadAttachment}
                          >
                            Download
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Card: Transaction History & Activity Log (Full Width with Horizontal Scroll Support) */}
            <div className="detail-section-card">
              <div className="detail-section-card__header">
                <strong>Transaction History & Activity Log</strong>
                <span>{activityLogEntries.length} Activity Records</span>
              </div>
              <div className="detail-section-card__body" style={{ padding: 0 }}>
                <div className="table-scroll">
                  <table className="audit-log-table">
                    <thead>
                      <tr>
                        <th style={{ width: "160px" }}>User / Actor</th>
                        <th>Activity Performed</th>
                        <th style={{ width: "180px" }}>Timestamp</th>
                        <th style={{ width: "120px" }}>Activity Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activityLogEntries.map((log) => (
                        <tr key={log.id}>
                          <td>
                            <strong>{log.actor}</strong>
                            <small style={{ display: "block", color: "var(--muted)", fontSize: "10px" }}>
                              {log.role}
                            </small>
                          </td>
                          <td>{log.action}</td>
                          <td style={{ fontFamily: "ui-monospace, monospace", fontSize: "11px" }}>
                            {log.timestamp}
                          </td>
                          <td>
                            <Badge tone={log.tone}>{log.statusLabel}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* KWT Official PR Print Preview Modal */}
      <KwtPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        title="Print Purchase Requisition"
        documentCode={printVariant === "internal" ? "KWT-PPIC-001" : "KWT-PPIC-002"}
        hasVariantSwitcher={true}
        activeVariant={printVariant}
        onVariantChange={setPrintVariant}
        onPrint={handleExecutePrint}
      >
        <KwtPrintTemplatePr
          variant={printVariant}
          docNumber={docNumber}
          date={reqDate}
          department={dept}
          section={sectionName}
          items={items.map((it, idx) => ({
            no: idx + 1,
            itemName: it.itemName || it.item || it.name || "Material Item",
            quantity: typeof it.quantity === "number" || typeof it.quantity === "string" ? it.quantity : 1,
            unit: it.unit || "-",
            requiredDate: it.dueDate || dueDate || reqDate,
            facility: it.facility || "Non Fasilitas",
            remark: it.remark || remark || "-",
          }))}
          approved1By={approvalState.approved1By}
          approved2By={approvalState.approved2By}
          createdBy={createdBy}
        />
      </KwtPrintModal>

      {/* Hidden Print Target for Direct Browser Print (Ctrl+P) */}
      <div className="kwt-print-only-container">
        <KwtPrintTemplatePr
          variant={printVariant}
          docNumber={docNumber}
          date={reqDate}
          department={dept}
          section={sectionName}
          items={items.map((it, idx) => ({
            no: idx + 1,
            itemName: it.itemName || it.item || it.name || "Material Item",
            quantity: typeof it.quantity === "number" || typeof it.quantity === "string" ? it.quantity : 1,
            unit: it.unit || "-",
            requiredDate: it.dueDate || dueDate || reqDate,
            facility: it.facility || "Non Fasilitas",
            remark: it.remark || remark || "-",
          }))}
          approved1By={approvalState.approved1By}
          approved2By={approvalState.approved2By}
          createdBy={createdBy}
        />
      </div>
    </>
  );
}

export default PurchaseRequisitionDetail;
