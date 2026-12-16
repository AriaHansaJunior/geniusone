import React, { useState, useEffect, useMemo } from "react";
import { Button } from "../../../../components/ui/Button";
import { Icon } from "../../../../components/ui/Icon";
import { ConfirmDialog } from "../../../../components/ui/ConfirmDialog";
import { CustomDatePicker } from "../../../../components/ui/CustomDatePicker";
import { CustomSelect } from "../../../../components/ui/CustomSelect";
import { LoadingBuffer } from "../../../../components/ui/LoadingBuffer";
import {
  requestMaterialTypesList,
  requestMaterialDestinationsList,
} from "./request-material-data";
import { ItemPickerModal } from "./ItemPickerModal";
import { useAuthPermission } from "../../../../context/AuthPermissionContext";
import {
  fetchMasterLookupsApi,
  fetchMasterItems,
  fetchStockItemsReportApi,
} from "../../../../data/masterApi";
import type {
  RequestMaterialItemRow,
  RequestMaterialRecord,
} from "./request-material-types";
import type { ItemRecord } from "../../../Exim/Master/Item/item-types";

interface RequestMaterialCreateProps {
  onSave: (record: RequestMaterialRecord) => void | Promise<any>;
  onCancel: () => void;
  availableTypesOfRequest?: string[];
  availableDestinations?: string[];
}

interface LookupItem {
  id: number;
  code?: string;
  name: string;
  warehouses_id?: number | null;
  warehouse?: { id: number; name: string } | null;
}

export function RequestMaterialCreate({
  onSave,
  onCancel,
  availableTypesOfRequest,
  availableDestinations,
}: RequestMaterialCreateProps) {
  const { currentUser } = useAuthPermission();

  // DB Lookups
  const [lookups, setLookups] = useState<{
    typeOfRequests: LookupItem[];
    departments: LookupItem[];
    warehouses: LookupItem[];
    destinationLocations: LookupItem[];
  }>({
    typeOfRequests: [],
    departments: [],
    warehouses: [],
    destinationLocations: [],
  });
  const [masterItems, setMasterItems] = useState<ItemRecord[]>([]);
  const [warehouseStockMap, setWarehouseStockMap] = useState<Record<number, Record<number, number>>>({});
  const [totalItemStockMap, setTotalItemStockMap] = useState<Record<number, number>>({});
  const [loadingLookups, setLoadingLookups] = useState(true);
  const [saving, setSaving] = useState(false);

  // Header form states - Department follows logged-in user from backend
  const [typeOfRequest, setTypeOfRequest] = useState("");
  const [typeOfRequestId, setTypeOfRequestId] = useState<number | undefined>();
  const [requestDate, setRequestDate] = useState("");
  const [warehouseDestination, setWarehouseDestination] = useState("");
  const [warehousesId, setWarehousesId] = useState<number | undefined>();
  const [requestNote, setRequestNote] = useState("");

  const userDepartmentId = currentUser?.department_id ?? currentUser?.departments_id ?? undefined;
  const userDepartmentName =
    currentUser?.department && currentUser.department !== "-"
      ? currentUser.department.trim()
      : "";

  const matchedUserDept = useMemo(() => {
    if (userDepartmentId) {
      const byId = lookups.departments.find((d) => Number(d.id) === Number(userDepartmentId));
      if (byId) return byId;
    }
    if (userDepartmentName) {
      const byName = lookups.departments.find(
        (d) => d.name.trim().toLowerCase() === userDepartmentName.toLowerCase()
      );
      if (byName) return byName;
    }
    return undefined;
  }, [lookups.departments, userDepartmentId, userDepartmentName]);

  const departmentsId = matchedUserDept ? Number(matchedUserDept.id) : (userDepartmentId ? Number(userDepartmentId) : undefined);
  const department = matchedUserDept?.name || userDepartmentName;
  const assignedWarehouseId =
    currentUser?.warehouses_id ??
    currentUser?.warehouse_id ??
    matchedUserDept?.warehouses_id ??
    currentUser?.effective_warehouse_id ??
    undefined;

  useEffect(() => {
    let cancelled = false;
    setLoadingLookups(true);

    Promise.all([
      fetchMasterLookupsApi(),
      fetchMasterItems(),
      fetchStockItemsReportApi({ per_page: 500 }).catch(() => []),
    ])
      .then(([data, itemsData, stockData]) => {
        if (cancelled) return;
        const d = data || {};
        setLookups({
          typeOfRequests: Array.isArray(d.type_of_requests) ? d.type_of_requests : [],
          departments: Array.isArray(d.departments) ? d.departments : [],
          warehouses: Array.isArray(d.warehouses) ? d.warehouses : [],
          destinationLocations: Array.isArray(d.destination_locations) ? d.destination_locations : [],
        });
        if (Array.isArray(itemsData)) {
          setMasterItems(itemsData);
        }
        if (Array.isArray(stockData)) {
          const perWh: Record<number, Record<number, number>> = {};
          const totals: Record<number, number> = {};
          stockData.forEach((row) => {
            const itemId = Number(row.itemId || 0);
            const whId = Number(row.warehouseId || 0);
            const avail = Number(row.availableQty ?? row.quantity ?? 0);
            if (!itemId) return;
            totals[itemId] = (totals[itemId] || 0) + avail;
            if (whId) {
              if (!perWh[whId]) perWh[whId] = {};
              perWh[whId][itemId] = (perWh[whId][itemId] || 0) + avail;
            }
          });
          setWarehouseStockMap(perWh);
          setTotalItemStockMap(totals);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setNotification({
            type: "error",
            message: err?.message || "Failed to load Request Material lookup data from server.",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingLookups(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const itemSelectOptions = useMemo(
    () => [
      { value: "", label: "-- Select Master Item --" },
      ...masterItems.map((m) => ({
        value: String(m.id),
        label: m.itemCode ? `${m.itemCode} - ${m.itemName}` : m.itemName,
      })),
    ],
    [masterItems]
  );

  // GeniusOne Custom Notification & Validation State
  const [notification, setNotification] = useState<{
    type: "error" | "warning" | "success" | "info";
    message: string;
  } | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Item picker modal state
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  // Unsaved changes confirmation dialog
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // Items grid state - Empty by default
  const [items, setItems] = useState<RequestMaterialItemRow[]>([]);

  // Track if form has been touched/dirtied
  const isDirty = Boolean(
    typeOfRequest.trim() !== "" ||
    requestDate.trim() !== "" ||
    warehouseDestination.trim() !== "" ||
    requestNote.trim() !== "" ||
    items.length > 0
  );

  // Clear specific field error when modified
  const clearFieldError = (fieldName: string) => {
    if (formErrors[fieldName]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[fieldName];
        return next;
      });
    }
  };

  // Add empty item row
  const handleAddEmptyRow = () => {
    try {
      const newRow: RequestMaterialItemRow = {
        id: `row-${Date.now()}`,
        origin_warehouses_id: warehousesId,
        originWarehouseName: warehouseDestination || "",
        itemCode: "",
        externalCode: "—",
        itemName: "",
        unit: "PCE",
        jobNumber: "",
        size: "",
        stockQty: 0,
        pendingQty: 0,
        requestQty: 1,
        remark: "",
      };
      setItems((prev) => [...prev, newRow]);
      clearFieldError("items");
    } catch (err: any) {
      setNotification({
        type: "error",
        message: err?.message || "Failed to add new item row.",
      });
    }
  };

  const resolveWarehouseItemStock = (
    itemId?: number,
    fallbackStock?: number,
    targetWarehouseId?: number
  ): number => {
    const whId = targetWarehouseId ?? warehousesId;
    if (!itemId) return typeof fallbackStock === "number" ? fallbackStock : 0;
    if (whId) {
      return Number(warehouseStockMap[whId]?.[itemId] ?? 0);
    }
    if (totalItemStockMap[itemId] !== undefined) {
      return totalItemStockMap[itemId];
    }
    return typeof fallbackStock === "number" ? fallbackStock : 0;
  };

  const resolveDefaultOriginWarehouseId = (itemId?: number, masterWhId?: number): number | undefined => {
    if (masterWhId) {
      const masterStock = itemId ? Number(warehouseStockMap[Number(masterWhId)]?.[itemId] ?? 0) : 0;
      if (masterStock > 0) return Number(masterWhId);
    }
    if (itemId) {
      const matchEntry = Object.entries(warehouseStockMap).find(([, itemMap]) => Number(itemMap?.[itemId] ?? 0) > 0);
      if (matchEntry) return Number(matchEntry[0]);
    }
    if (masterWhId) return Number(masterWhId);
    return warehousesId ?? (lookups.warehouses[0]?.id ? Number(lookups.warehouses[0].id) : undefined);
  };

  useEffect(() => {
    if (!assignedWarehouseId || lookups.warehouses.length === 0) return;
    const targetWh = lookups.warehouses.find((w) => Number(w.id) === Number(assignedWarehouseId));
    if (!targetWh) return;
    const nextWhId = Number(targetWh.id);
    setWarehousesId((prev) => (prev === nextWhId ? prev : nextWhId));
    setWarehouseDestination((prev) => (prev === targetWh.name ? prev : targetWh.name));
    clearFieldError("warehouseDestination");
  }, [assignedWarehouseId, lookups.warehouses]);

  // Add items from ItemPickerModal
  const handleSelectItemsFromCatalog = (selected: ItemRecord[]) => {
    try {
      if (!selected || selected.length === 0) {
        return;
      }

      const newRows: RequestMaterialItemRow[] = selected.map((s, idx) => {
        const numericId = s.id && /^\d+$/.test(String(s.id)) ? Number(s.id) : undefined;
        const originWhId = resolveDefaultOriginWarehouseId(numericId, s.warehouses_id);
        const originWhName =
          lookups.warehouses.find((w) => Number(w.id) === Number(originWhId))?.name ||
          s.warehouseName ||
          "";
        return {
          id: `row-${Date.now()}-${idx}`,
          items_id: numericId,
          origin_warehouses_id: originWhId,
          originWarehouseName: originWhName,
          itemCode: s.itemCode || "",
          externalCode: s.kodeEksternal || "—",
          itemName: s.itemName || "",
          unit: s.smallestUnitCode || s.smallestUnitName || "PCE",
          jobNumber: "",
          size: "",
          stockQty: resolveWarehouseItemStock(numericId, s.stock, originWhId),
          pendingQty: 0.0,
          requestQty: 1.0,
          remark: "",
        };
      });

      setItems((prev) => {
        // Filter out completely blank rows if any
        const filtered = prev.filter(
          (p) => p.itemCode.trim() !== "" || p.itemName.trim() !== ""
        );
        return [...filtered, ...newRows];
      });

      clearFieldError("items");
    } catch (err: any) {
      setNotification({
        type: "error",
        message: err?.message || "Failed to import selected items.",
      });
    }
  };

  // Update a single item row
  const handleUpdateRow = (
    id: string,
    field: keyof RequestMaterialItemRow,
    value: any
  ) => {
    try {
      setItems((prev) =>
        prev.map((r) => {
          if (r.id === id) {
            return { ...r, [field]: value };
          }
          return r;
        })
      );
      // Clear row error if any
      setFormErrors((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => {
          if (k.startsWith(`item_`) && k.includes(field)) {
            delete next[k];
          }
        });
        return next;
      });
    } catch (err: any) {
      console.warn("Error updating row:", err);
    }
  };

  // Remove an item row
  const handleRemoveRow = (id: string) => {
    try {
      if (!id) return;
      setItems((prev) => prev.filter((r) => r.id !== id));
    } catch (err: any) {
      setNotification({
        type: "error",
        message: err?.message || "Failed to remove item row.",
      });
    }
  };

  // Validate form fields with custom GeniusOne error messages
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!typeOfRequest.trim()) {
      errors.typeOfRequest = "Type of Request is required.";
    }

    if (!requestDate.trim()) {
      errors.requestDate = "Request Date is required.";
    }

    if (!department.trim()) {
      errors.department = "Logged-in user does not have a valid Department assigned.";
    }

    if (!warehouseDestination.trim()) {
      errors.warehouseDestination = "Warehouse Destination is required.";
    }

    if (items.length === 0) {
      errors.items = "Please add at least one material item to this requisition.";
    } else {
      const requestedTotals: Record<string, number> = {};
      items.forEach((item, index) => {
        if (!item.itemName.trim() && !item.itemCode.trim()) {
          errors[`item_${index}_name`] = `Row ${index + 1}: Item name or code is required.`;
        }
        const effectiveOriginWhId = item.origin_warehouses_id || warehousesId;
        if (!effectiveOriginWhId) {
          errors[`item_${index}_origin`] = `Row ${index + 1}: Origin Warehouse is required.`;
        }
        if (!item.requestQty || item.requestQty <= 0 || isNaN(Number(item.requestQty))) {
          errors[`item_${index}_qty`] = `Row ${index + 1}: Request quantity must be greater than 0.`;
        } else if (effectiveOriginWhId && item.items_id) {
          const totalKey = `${effectiveOriginWhId}_${item.items_id}`;
          requestedTotals[totalKey] = (requestedTotals[totalKey] || 0) + Number(item.requestQty);
          const available = resolveWarehouseItemStock(item.items_id, item.stockQty, effectiveOriginWhId);
          if (requestedTotals[totalKey] > available + 1e-6) {
            errors[`item_${index}_qty`] = `Exceeds available warehouse stock (${available.toFixed(2)}).`;
          }
        }
      });
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle Save
  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setNotification(null);

    try {
      setSaving(true);
      if (!validateForm()) {
        setNotification({
          type: "error",
          message: "Please complete all required fields highlighted below before saving.",
        });
        return;
      }

      // Generate formatted Request Code
      const randomNum = Math.floor(100 + Math.random() * 900);
      const requestCode = `REQ-WH-2026-${randomNum}`;
      const now = new Date();
      const formattedDate = `${String(now.getDate()).padStart(2, "0")}-${String(
        now.getMonth() + 1
      ).padStart(2, "0")}-${now.getFullYear()} ${String(now.getHours()).padStart(
        2,
        "0"
      )}:${String(now.getMinutes()).padStart(2, "0")}`;

      const newRecord: RequestMaterialRecord = {
        id: requestCode,
        no: 1,
        requestCode,
        requestDate,
        destinationLocation: "",
        department,
        typeOfRequest,
        jobNumber: "",
        customer: "",
        requestNote: requestNote.trim() || "Material request created via GeniusOne portal.",
        totalItems: items.length,
        approval: "Draft",
        projectType: "",
        createdDate: formattedDate,
        lastUpdatedDate: formattedDate,
        createdBy: currentUser?.name || "System User",
        warehouseDestination,
        type_of_request_id: typeOfRequestId,
        departments_id: departmentsId,
        warehouses_id: warehousesId,
        approved1At: "—",
        approved2At: "—",
        revisionCount: 0,
        items,
      };

      await onSave(newRecord);
    } catch (err: any) {
      setNotification({
        type: "error",
        message: err?.message || "An unexpected error occurred while saving the request.",
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  };

  // Handle Cancel click with dirty check
  const handleCancelClick = () => {
    if (isDirty) {
      setShowCancelConfirm(true);
    } else {
      onCancel();
    }
  };

  return (
    <div className="request-material-create-page transaction-create-page">
      {/* Top Header - Pure title without duplicate buttons */}
      <div
        className="table-panel__header"
        style={{
          padding: "0 0 16px 0",
          borderBottom: "1px solid var(--line)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <span className="eyebrow">WAREHOUSE REQUEST</span>
          <h2
            className="table-panel__title"
            style={{ margin: "2px 0 0 0", fontSize: "20px", fontWeight: 800 }}
          >
            Create Request Material
          </h2>
        </div>
      </div>

      {/* GeniusOne Custom Notification Banner */}
      {notification && (
        <div
          style={{
            padding: "12px 16px",
            background: notification.type === "error" ? "#fef2f2" : "#f0fdf4",
            border: `1px solid ${notification.type === "error" ? "#fecaca" : "#bbf7d0"
              }`,
            borderRadius: "var(--radius-sm)",
            color: notification.type === "error" ? "#b91c1c" : "#15803d",
            fontSize: "13px",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Icon
              name={notification.type === "error" ? "alertTriangle" : "check"}
              size={16}
            />
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            style={{
              border: 0,
              background: "transparent",
              cursor: "pointer",
              fontWeight: 700,
              fontSize: "16px",
              color: "inherit",
              lineHeight: 1,
            }}
            title="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      {/* Header Fields Form Panel */}
      <form onSubmit={handleSave} className="tx-panel" style={{ padding: "20px 24px" }}>
        {loadingLookups && (
          <LoadingBuffer
            variant="inline"
            label="Loading request types, departments, warehouses, and job numbers..."
          />
        )}
        <h3 className="master-section-heading">
          Transaction Information
        </h3>

        <div className="master-form-auto-grid">
          {/* Type of Request (Required) */}
          <div className="master-form-group">
            <label className="master-form-label">
              Type of Request <span className="required-asterisk">*</span>
            </label>
            <CustomSelect
              searchable
              required
              invalid={Boolean(formErrors.typeOfRequest)}
              value={typeOfRequestId ? String(typeOfRequestId) : typeOfRequest}
              onChange={(val) => {
                const chosen = lookups.typeOfRequests.find((t) => String(t.id) === val);
                if (chosen) {
                  setTypeOfRequestId(Number(chosen.id));
                  setTypeOfRequest(chosen.name);
                } else {
                  setTypeOfRequestId(undefined);
                  setTypeOfRequest(val);
                }
                clearFieldError("typeOfRequest");
              }}
              placeholder={loadingLookups ? "Loading types..." : "-- Select Type of Request --"}
              disabled={loadingLookups}
              options={[
                { value: "", label: "-- Select Type of Request --" },
                ...(lookups.typeOfRequests.length > 0
                  ? lookups.typeOfRequests.map((t) => ({
                    value: String(t.id),
                    label: t.name,
                  }))
                  : (availableTypesOfRequest && availableTypesOfRequest.length > 0
                    ? availableTypesOfRequest
                    : requestMaterialTypesList.filter((t) => t !== "All Types")
                  ).map((t) => ({ value: t, label: t }))),
              ]}
            />
            {formErrors.typeOfRequest && (
              <span
                style={{
                  color: "#dc2626",
                  fontSize: "11px",
                  fontWeight: 600,
                  marginTop: "4px",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <Icon name="alertTriangle" size={12} />
                {formErrors.typeOfRequest}
              </span>
            )}
          </div>

          {/* Request Date (Required) */}
          <div className="master-form-group">
            <label className="master-form-label">
              Request Date <span className="required-asterisk">*</span>
            </label>
            <CustomDatePicker
              required
              invalid={Boolean(formErrors.requestDate)}
              value={requestDate}
              onChange={(val) => {
                setRequestDate(val);
                clearFieldError("requestDate");
              }}
              className={formErrors.requestDate ? "has-error" : ""}
            />
            {formErrors.requestDate && (
              <span
                style={{
                  color: "#dc2626",
                  fontSize: "11px",
                  fontWeight: 600,
                  marginTop: "4px",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <Icon name="alertTriangle" size={12} />
                {formErrors.requestDate}
              </span>
            )}
          </div>

          {/* Department (Auto-assigned from logged-in user) */}
          <div className="master-form-group">
            <label htmlFor="rmUserDepartment" className="master-form-label">
              Department <span className="required-asterisk">*</span>
            </label>
            <input
              id="rmUserDepartment"
              type="text"
              className={`master-form-input tx-input-cell--disabled ${formErrors.department ? "has-error" : ""}`}
              value={department || "No Department Assigned"}
              readOnly
              disabled
            />
            {formErrors.department && (
              <span
                style={{
                  color: "#dc2626",
                  fontSize: "11px",
                  fontWeight: 600,
                  marginTop: "4px",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <Icon name="alertTriangle" size={12} />
                {formErrors.department}
              </span>
            )}
          </div>

          {/* Warehouse Destination with Checkbox */}
          <div className="master-form-group">
            <label className="master-form-label">
              Warehouse Destination <span className="required-asterisk">*</span>
            </label>
            <CustomSelect
              searchable
              required
              invalid={Boolean(formErrors.warehouseDestination)}
              value={warehousesId ? String(warehousesId) : warehouseDestination}
              onChange={(val) => {
                if (assignedWarehouseId) return;
                const chosen = lookups.warehouses.find((w) => String(w.id) === val);
                const nextWhId = chosen ? Number(chosen.id) : undefined;
                if (chosen) {
                  setWarehousesId(nextWhId);
                  setWarehouseDestination(chosen.name);
                } else {
                  setWarehousesId(undefined);
                  setWarehouseDestination(val);
                }
                setItems((prev) =>
                  prev.map((row) => ({
                    ...row,
                    origin_warehouses_id: row.origin_warehouses_id || nextWhId,
                    originWarehouseName: row.originWarehouseName || (chosen ? chosen.name : val),
                    stockQty: resolveWarehouseItemStock(
                      row.items_id,
                      row.stockQty,
                      row.origin_warehouses_id || nextWhId
                    ),
                  }))
                );
                clearFieldError("warehouseDestination");
              }}
              placeholder={loadingLookups ? "Loading warehouses..." : "-- Select Warehouse Destination --"}
              disabled={loadingLookups || Boolean(assignedWarehouseId)}
              options={[
                { value: "", label: "-- Select Warehouse Destination --" },
                ...lookups.warehouses.map((w) => ({
                  value: String(w.id),
                  label: w.code ? `${w.code} - ${w.name}` : w.name,
                })),
              ]}
            />
            {formErrors.warehouseDestination && (
              <span
                style={{
                  color: "#dc2626",
                  fontSize: "11px",
                  fontWeight: 600,
                  marginTop: "4px",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <Icon name="alertTriangle" size={12} />
                {formErrors.warehouseDestination}
              </span>
            )}
          </div>
        </div>
      </form>

      {/* Item Table Grid Panel */}
      <div className="panel" style={{ padding: "0" }}>
        {/* Table Toolbar with Add Item & Upload Item */}
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid var(--line)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            background: "#f8fafc",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "14px", fontWeight: 800, color: "var(--ink)" }}>
              Requested Items
            </span>
            <span className="code-pill">{items.length} items</span>
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsPickerOpen(true)}
            >
              Upload item base on Item Material
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleAddEmptyRow}
            >
              Add Item
            </Button>
          </div>
        </div>

        {/* Validation Warning for Items */}
        {formErrors.items && (
          <div
            style={{
              padding: "10px 16px",
              background: "#fff1f2",
              borderBottom: "1px solid #fecdd3",
              color: "#be123c",
              fontSize: "12px",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Icon name="alertTriangle" size={14} />
            <span>{formErrors.items}</span>
          </div>
        )}

        {/* Responsive Grid Table */}
        <div className="table-frame">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: "45px", textAlign: "center" }} rowSpan={2}>
                    No.
                  </th>
                  <th style={{ minWidth: "220px" }} rowSpan={2}>
                    Item <span className="required-asterisk">*</span>
                  </th>
                  <th style={{ minWidth: "200px" }} rowSpan={2}>
                    Origin Warehouse <span className="required-asterisk">*</span>
                  </th>
                  <th
                    style={{
                      textAlign: "center",
                      borderBottom: "1px solid var(--line)",
                      background: "#f1f5f9",
                    }}
                    colSpan={3}
                  >
                    Quantity
                  </th>
                  <th style={{ minWidth: "160px" }} rowSpan={2}>
                    Remark
                  </th>
                  <th style={{ width: "60px", textAlign: "center" }} rowSpan={2}>
                    Action
                  </th>
                </tr>
                <tr>
                  <th style={{ width: "80px", textAlign: "right" }}>Stock</th>
                  <th style={{ width: "80px", textAlign: "right" }}>Pending</th>
                  <th style={{ width: "100px", textAlign: "right" }}>
                    Request <span className="required-asterisk">*</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{
                        textAlign: "center",
                        padding: "36px 16px",
                        color: "var(--muted)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <Icon name="archive" size={26} />
                        <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink)" }}>
                          No Requisition Items Added Yet
                        </span>
                        <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                          Click &quot;Add Item&quot; to insert a row or &quot;Upload item base on Item Material&quot; to choose from master materials.
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  items.map((row, index) => {
                    const rowNameError = formErrors[`item_${index}_name`];
                    const rowOriginError = formErrors[`item_${index}_origin`];
                    const rowQtyError = formErrors[`item_${index}_qty`];

                    return (
                      <tr key={row.id}>
                        <td
                          style={{
                            textAlign: "center",
                            color: "var(--muted)",
                            fontWeight: 600,
                          }}
                        >
                          {index + 1}
                        </td>

                        {/* Item */}
                        <td>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "4px",
                            }}
                          >
                            {masterItems.length > 0 ? (
                              <CustomSelect
                                className="tx-custom-select-cell"
                                searchable
                                required
                                invalid={Boolean(rowNameError)}
                                value={row.items_id ? String(row.items_id) : ""}
                                onChange={(val) => {
                                  const picked = masterItems.find((m) => String(m.id) === val);
                                  if (picked) {
                                    const nextOriginId =
                                      resolveDefaultOriginWarehouseId(Number(picked.id), picked.warehouses_id) ??
                                      row.origin_warehouses_id;
                                    const nextOriginName =
                                      lookups.warehouses.find((w) => Number(w.id) === Number(nextOriginId))?.name ||
                                      picked.warehouseName ||
                                      row.originWarehouseName ||
                                      "";
                                    setItems((prev) =>
                                      prev.map((r) =>
                                        r.id === row.id
                                          ? {
                                            ...r,
                                            items_id: Number(picked.id),
                                            origin_warehouses_id: nextOriginId,
                                            originWarehouseName: nextOriginName,
                                            itemCode: picked.itemCode || "",
                                            externalCode: picked.kodeEksternal || "—",
                                            itemName: picked.itemName || "",
                                            unit: picked.smallestUnitCode || picked.smallestUnitName || "PCE",
                                            size: "",
                                            stockQty: resolveWarehouseItemStock(
                                              Number(picked.id),
                                              picked.stock,
                                              nextOriginId
                                            ),
                                          }
                                          : r
                                      )
                                    );
                                    clearFieldError(`item_${index}_name`);
                                    clearFieldError(`item_${index}_origin`);
                                  }
                                }}
                                placeholder="-- Select Master Item --"
                                options={itemSelectOptions}
                              />
                            ) : (
                              <input
                                type="text"
                                className="master-form-input"
                                style={{
                                  padding: "4px 8px",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  borderColor: rowNameError ? "#ef4444" : undefined,
                                }}
                                value={row.itemName}
                                placeholder="Item name / description *"
                                required
                                onChange={(e) =>
                                  handleUpdateRow(row.id, "itemName", e.target.value)
                                }
                              />
                            )}
                            {rowNameError && (
                              <span
                                style={{
                                  color: "#dc2626",
                                  fontSize: "10.5px",
                                  fontWeight: 600,
                                }}
                              >
                                {rowNameError}
                              </span>
                            )}
                            {row.itemCode && (
                              <div style={{ display: "flex", gap: "6px" }}>
                                <span
                                  className="code-pill"
                                  style={{ fontSize: "10px" }}
                                >
                                  {row.itemCode}
                                </span>
                                <span
                                  style={{
                                    fontSize: "10.5px",
                                    color: "var(--muted)",
                                  }}
                                >
                                  Unit: {row.unit}
                                </span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Origin Warehouse (Left of Stock) */}
                        <td>
                          <CustomSelect
                            className="tx-custom-select-cell"
                            searchable
                            required
                            invalid={Boolean(rowOriginError)}
                            value={row.origin_warehouses_id ? String(row.origin_warehouses_id) : ""}
                            onChange={(val) => {
                              const chosenWh = lookups.warehouses.find((w) => String(w.id) === val);
                              const nextOriginId = chosenWh ? Number(chosenWh.id) : undefined;
                              const nextOriginName = chosenWh ? chosenWh.name : "";
                              setItems((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? {
                                      ...r,
                                      origin_warehouses_id: nextOriginId,
                                      originWarehouseName: nextOriginName,
                                      stockQty: resolveWarehouseItemStock(
                                        r.items_id,
                                        r.stockQty,
                                        nextOriginId
                                      ),
                                    }
                                    : r
                                )
                              );
                              clearFieldError(`item_${index}_origin`);
                              clearFieldError(`item_${index}_qty`);
                            }}
                            placeholder={loadingLookups ? "Loading warehouses..." : "-- Select Origin Warehouse --"}
                            disabled={loadingLookups}
                            options={[
                              { value: "", label: "-- Select Origin Warehouse --" },
                              ...lookups.warehouses.map((w) => ({
                                value: String(w.id),
                                label: w.code ? `${w.code} - ${w.name}` : w.name,
                              })),
                            ]}
                          />
                          {rowOriginError && (
                            <span className="master-form-error">
                              {rowOriginError}
                            </span>
                          )}
                        </td>

                        {/* Stock Qty (Read-Only) */}
                        <td
                          style={{
                            textAlign: "right",
                            fontVariantNumeric: "tabular-nums",
                            color: "var(--muted)",
                          }}
                        >
                          {row.stockQty.toFixed(2)}
                        </td>

                        {/* Pending Qty (Read-Only) */}
                        <td
                          style={{
                            textAlign: "right",
                            fontVariantNumeric: "tabular-nums",
                            color: "var(--muted)",
                          }}
                        >
                          {row.pendingQty.toFixed(2)}
                        </td>

                        {/* Request Qty (Editable) */}
                        <td style={{ textAlign: "right" }}>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            className="master-form-input"
                            style={{
                              width: "90px",
                              textAlign: "right",
                              padding: "4px 8px",
                              fontSize: "12px",
                              fontWeight: 700,
                              color: "var(--blue-700)",
                              borderColor: rowQtyError ? "#ef4444" : undefined,
                            }}
                            value={row.requestQty === 0 ? "" : row.requestQty}
                            placeholder="Qty *"
                            required
                            onChange={(e) =>
                              handleUpdateRow(
                                row.id,
                                "requestQty",
                                parseFloat(e.target.value) || 0
                              )
                            }
                          />
                          {rowQtyError && (
                            <span
                              style={{
                                color: "#dc2626",
                                fontSize: "10px",
                                fontWeight: 600,
                                display: "block",
                                marginTop: "2px",
                              }}
                            >
                              Required
                            </span>
                          )}
                        </td>

                        {/* Remark */}
                        <td>
                          <input
                            type="text"
                            className="master-form-input"
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            value={row.remark}
                            placeholder="Remark for this item"
                            onChange={(e) =>
                              handleUpdateRow(row.id, "remark", e.target.value)
                            }
                          />
                        </td>

                        {/* Action */}
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            className="icon-action"
                            style={{ margin: "0 auto", color: "var(--red-600)" }}
                            title="Remove item"
                            aria-label="Remove item"
                            onClick={() => handleRemoveRow(row.id)}
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Request Note Panel */}
      <div className="tx-panel" style={{ padding: "16px 20px" }}>
        <div className="master-form-group">
          <label className="master-form-label">
            Request Note{" "}
            <span style={{ color: "var(--muted)", textTransform: "none" }}>
              (Optional instruction or justification)
            </span>
          </label>
          <textarea
            className="master-form-textarea"
            rows={3}
            value={requestNote}
            onChange={(e) => setRequestNote(e.target.value)}
            placeholder="Enter request note or purpose for this material issuance..."
          />
        </div>
      </div>

      {/* Bottom Action Buttons - Single standard action bar without duplicates */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: "12px",
          padding: "16px 0",
        }}
      >
        <Button
          type="button"
          variant="secondary"
          onClick={handleCancelClick}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="primary"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>

      {/* Item Picker Modal */}
      <ItemPickerModal
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onSelectItems={handleSelectItemsFromCatalog}
      />

      {/* Confirmation Dialog for Leaving with Unsaved Changes */}
      <ConfirmDialog
        isOpen={showCancelConfirm}
        title="Discard Changes?"
        message="You have unsaved entries in this Request Material form. Are you sure you want to cancel and return to the list?"
        confirmLabel="Discard & Leave"
        cancelLabel="Stay on Form"
        confirmVariant="danger"
        icon="alertTriangle"
        onConfirm={onCancel}
        onCancel={() => setShowCancelConfirm(false)}
      />
    </div>
  );
}

export default RequestMaterialCreate;
