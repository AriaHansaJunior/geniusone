import React, { useState, useEffect, useRef } from "react";
import { Button } from "../../../components/ui/Button";
import { Icon } from "../../../components/ui/Icon";
import { Badge } from "../../../components/ui/Badge";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { CustomDatePicker } from "../../../components/ui/CustomDatePicker";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { LoadingBuffer } from "../../../components/ui/LoadingBuffer";
import { ItemPickerModal } from "../../Exim/Master/Item/ItemPickerModal";
import type { ItemRecord } from "../../Exim/Master/Item/item-types";
import { apiFetch, createPurchaseRequisition } from "../../../data/api";
import type { PRItemRow } from "./PurchaseRequisitionCreate";

interface PrInternalCreateProps {
  onBack: () => void;
  onSaveSuccess?: (newPR: any) => void;
  onSwitchToProduction?: () => void;
  availableItems?: ItemRecord[];
}

export function PrInternalCreate({
  onBack,
  onSaveSuccess,
  onSwitchToProduction,
  availableItems,
}: PrInternalCreateProps) {
  const masterItems = availableItems && availableItems.length > 0 ? availableItems : [];
  const today = new Date().toISOString().slice(0, 10);
  const defaultDue = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [date, setDate] = useState(today);
  const [dueDate, setDueDate] = useState(defaultDue);
  const [deptRequest, setDeptRequest] = useState("");
  const [section, setSection] = useState("");
  const [note, setNote] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dbDepartments, setDbDepartments] = useState<string[]>([]);
  const [dbSections, setDbSections] = useState<string[]>([]);
  const [loadingLookups, setLoadingLookups] = useState(true);

  const [items, setItems] = useState<PRItemRow[]>([]);
  const [isItemPickerOpen, setIsItemPickerOpen] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    let isMounted = true;
    setLoadingLookups(true);
    Promise.all([
      apiFetch("/api/exim/master/departments?per_page=100")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (isMounted && d?.data && Array.isArray(d.data)) {
            const names = d.data.map((item: any) => item.name || item.departmentName).filter(Boolean);
            if (names.length > 0) setDbDepartments(names);
          }
        })
        .catch(() => {}),
      apiFetch("/api/exim/master/sections?per_page=100")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (isMounted && d?.data && Array.isArray(d.data)) {
            const names = d.data.map((item: any) => item.name || item.sectionName).filter(Boolean);
            if (names.length > 0) setDbSections(names);
          }
        })
        .catch(() => {}),
    ]).finally(() => {
      if (isMounted) setLoadingLookups(false);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleAddFromMasterPicker = (pickedItems: ItemRecord[]) => {
    const newRows: PRItemRow[] = pickedItems.map((item, idx) => ({
      id: `pri-${Date.now()}-${idx}`,
      items_id: Number(item.id) || undefined,
      jobNumber: "",
      itemCode: item.itemCode,
      itemName: item.itemName,
      unit: item.smallestUnitCode || "PCE",
      currentStock: item.stock || 0,
      quantity: 1,
      dueDate,
      facility: item.facility === "FASILITAS" ? "Fasilitas" : "Non Fasilitas",
      remark: "",
    }));
    setItems((prev) => [...prev, ...newRows]);
  };

  const handleRemoveRow = (rowId: string) => {
    setItems((prev) => prev.filter((item) => item.id !== rowId));
  };

  const handleUpdateRow = (rowId: string, field: keyof PRItemRow, val: any) => {
    setItems((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: val } : row))
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNotification({ type: "error", message: "Attachment file size cannot exceed 2 MB." });
      e.target.value = "";
      return;
    }
    setAttachmentName(file.name);
    setSelectedFile(file);
  };

  const handleSaveClick = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!date) errors.date = "Date is required.";
    if (!dueDate) errors.dueDate = "Due Date is required.";
    if (!deptRequest) errors.deptRequest = "Department is required.";
    if (!section) errors.section = "Section is required.";

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setNotification({ type: "error", message: "Please complete all required header fields." });
      return;
    }

    if (items.length === 0) {
      setNotification({ type: "error", message: "Please add at least one Non-Production item." });
      return;
    }

    setFormErrors({});
    setShowSaveConfirm(true);
  };

  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    try {
      const payload = {
        deptRequest,
        section,
        date,
        due_date: dueDate,
        pr_type: "Internal",
        pr_category: "NON_PRODUCTION",
        note: note || undefined,
        items: items.map((it) => ({
          items_id: it.items_id,
          itemCode: it.itemCode,
          itemName: it.itemName,
          quantity: Number(it.quantity),
          due_date: it.dueDate || dueDate,
          remark: it.remark || note || "",
        })),
      };

      const res = await createPurchaseRequisition(payload as any);
      if (selectedFile && res?.data?.id) {
        const fd = new FormData();
        fd.append("attachment", selectedFile);
        await apiFetch(`/api/procurement/pr/${res.data.id}/attachment`, {
          method: "POST",
          body: fd,
        }).catch(() => {});
      }

      setShowSaveConfirm(false);
      setNotification({ type: "success", message: "PR Internal submitted successfully." });
      setTimeout(() => {
        if (onSaveSuccess) onSaveSuccess(res?.data || payload);
        else onBack();
      }, 600);
    } catch (err: any) {
      setShowSaveConfirm(false);
      setNotification({ type: "error", message: err?.message || "Failed to save PR Internal." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="tx-form-container">
      <div className="tx-page-header">
        <h1 className="tx-page-title">Add PR Internal (Non-Production)</h1>
      </div>

      {notification && (
        <div className={`department-alert department-alert--${notification.type === "error" ? "warning" : "success"}`}>
          <Icon name={notification.type === "error" ? "alertTriangle" : "check"} size={16} />
          <div className="department-alert__content">
            <strong>{notification.type === "error" ? "Validation Notice" : "Success"}</strong>
            <p>{notification.message}</p>
          </div>
          <button
            type="button"
            className="department-alert-close"
            onClick={() => setNotification(null)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      <div className="tx-panel">
        <form onSubmit={handleSaveClick}>
          {loadingLookups && (
            <LoadingBuffer variant="inline" label="Loading departments and sections..." />
          )}

          {/* PR Type Classification Switcher at top of PR creation */}
          <div className="pr-type-selector-bar">
            <div className="pr-type-selector-bar__label">
              <strong>Requisition Need Type</strong>
              <span>Non-Production requisitions are routed to PR Internal</span>
            </div>
            <div className="pr-type-selector-bar__options">
              <Button
                type="button"
                variant="outline"
                onClick={() => onSwitchToProduction?.()}
              >
                Produksi (PR Standard)
              </Button>
              <Button type="button" variant="primary">
                Non-Produksi (PR Internal)
              </Button>
            </div>
          </div>

          <div className="tx-header-grid">
            <div className="master-form-group">
              <label htmlFor="priDate" className="master-form-label">
                Date <span className="required-asterisk">*</span>
              </label>
              <CustomDatePicker
                id="priDate"
                required
                invalid={Boolean(formErrors.date)}
                value={date}
                onChange={(val) => {
                  setDate(val);
                  if (dueDate && val && dueDate < val) setDueDate(val);
                  if (formErrors.date) setFormErrors((prev) => ({ ...prev, date: "" }));
                }}
              />
            </div>

            <div className="master-form-group">
              <label htmlFor="priDueDate" className="master-form-label">
                Due Date <span className="required-asterisk">*</span>
              </label>
              <CustomDatePicker
                id="priDueDate"
                required
                invalid={Boolean(formErrors.dueDate)}
                value={dueDate}
                min={date}
                onChange={(val) => {
                  setDueDate(val);
                  if (formErrors.dueDate) setFormErrors((prev) => ({ ...prev, dueDate: "" }));
                }}
              />
            </div>

            <div className="master-form-group">
              <label htmlFor="priDept" className="master-form-label">
                Department <span className="required-asterisk">*</span>
              </label>
              <CustomSelect
                id="priDept"
                searchable
                required
                invalid={Boolean(formErrors.deptRequest)}
                value={deptRequest}
                onChange={(val) => {
                  setDeptRequest(val);
                  if (formErrors.deptRequest) setFormErrors((prev) => ({ ...prev, deptRequest: "" }));
                }}
                placeholder="Select Department..."
                options={[
                  { value: "", label: "Select Department..." },
                  ...Array.from(new Set(dbDepartments)).map((d) => ({ value: d, label: d })),
                ]}
              />
            </div>

            <div className="master-form-group">
              <label htmlFor="priSection" className="master-form-label">
                Section <span className="required-asterisk">*</span>
              </label>
              <CustomSelect
                id="priSection"
                searchable
                required
                invalid={Boolean(formErrors.section)}
                value={section}
                onChange={(val) => {
                  setSection(val);
                  if (formErrors.section) setFormErrors((prev) => ({ ...prev, section: "" }));
                }}
                placeholder="Select Section..."
                options={[
                  { value: "", label: "Select Section..." },
                  ...Array.from(new Set(dbSections)).map((s) => ({ value: s, label: s })),
                ]}
              />
            </div>

            <div className="master-form-group">
              <label htmlFor="priAttachment" className="master-form-label">
                Attachment
              </label>
              <div className="pr-attachment-row">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose File
                </Button>
                <input
                  ref={fileInputRef}
                  id="priAttachment"
                  type="file"
                  className="hidden-file-input"
                  accept=".doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.pdf"
                  onChange={handleFileChange}
                />
                <span className="pr-attachment-filename">
                  {attachmentName || "No file chosen"}
                </span>
              </div>
            </div>
          </div>

          <div className="master-form-group pr-note-group">
            <label htmlFor="priNote" className="master-form-label">
              Note / Remarks
            </label>
            <textarea
              id="priNote"
              className="master-form-input pr-note-textarea"
              rows={2}
              placeholder="Optional internal requisition remarks..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="tx-items-toolbar">
            <div className="tx-items-toolbar__left">
              <strong>Non-Production Items</strong>
              <Badge tone="orange">Non-Produksi</Badge>
            </div>
            <Button type="button" variant="primary" onClick={() => setIsItemPickerOpen(true)}>
              Pick Item
            </Button>
          </div>

          <div className="table-scroll">
            <table className="tx-grid-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Item</th>
                  <th>Unit</th>
                  <th>Quantity</th>
                  <th>Due Date</th>
                  <th>Remark</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.length > 0 ? (
                  items.map((row, idx) => (
                    <tr key={row.id}>
                      <td>{idx + 1}</td>
                      <td>
                        <div><strong>{row.itemName}</strong></div>
                        {row.itemCode && <small className="code-pill">{row.itemCode}</small>}
                      </td>
                      <td>{row.unit}</td>
                      <td>
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          className="master-form-input"
                          value={row.quantity}
                          onChange={(e) => handleUpdateRow(row.id, "quantity", Number(e.target.value) || 0)}
                          required
                        />
                      </td>
                      <td>
                        <CustomDatePicker
                          value={row.dueDate}
                          min={date}
                          onChange={(val) => handleUpdateRow(row.id, "dueDate", val)}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="master-form-input"
                          placeholder="Item remark..."
                          value={row.remark}
                          onChange={(e) => handleUpdateRow(row.id, "remark", e.target.value)}
                        />
                      </td>
                      <td>
                        <Button type="button" variant="danger" onClick={() => handleRemoveRow(row.id)}>
                          Remove
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="empty-table-cell">
                      No non-production items added yet. Click Pick Item to select items.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="tx-actions-bar">
            <Button type="button" variant="ghost" onClick={() => setShowCancelConfirm(true)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </div>

      <ItemPickerModal
        isOpen={isItemPickerOpen}
        items={masterItems}
        alreadySelectedCodes={items.map((i) => i.itemCode || "").filter(Boolean)}
        requiredCategory="Non-Produksi"
        showClassificationBadge={true}
        onAddItems={handleAddFromMasterPicker}
        onClose={() => setIsItemPickerOpen(false)}
      />

      <ConfirmDialog
        isOpen={showCancelConfirm}
        title="Discard Changes?"
        message="Are you sure you want to cancel? Unsaved PR Internal details will be lost."
        confirmLabel="Discard"
        cancelLabel="Continue Editing"
        confirmVariant="danger"
        onConfirm={onBack}
        onCancel={() => setShowCancelConfirm(false)}
      />

      <ConfirmDialog
        isOpen={showSaveConfirm}
        title="Submit PR Internal?"
        message={`Submit PR Internal with ${items.length} item(s) for ${deptRequest}?`}
        confirmLabel="Confirm & Save"
        cancelLabel="Review Form"
        confirmVariant="primary"
        isLoading={isSubmitting}
        onConfirm={handleConfirmSubmit}
        onCancel={() => setShowSaveConfirm(false)}
      />
    </div>
  );
}

export default PrInternalCreate;
