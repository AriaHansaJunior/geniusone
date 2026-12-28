import React, { useMemo, useState } from "react";
import { Button } from "../../../../components/ui/Button";
import { SearchField } from "../../../../components/ui/SearchField";
import { Pagination } from "../../../../components/ui/Pagination";
import { Icon } from "../../../../components/ui/Icon";
import { CustomSelect } from "../../../../components/ui/CustomSelect";
import { TableLoadingRow } from "../../../../components/ui/LoadingBuffer";
import { itemCategories, itemClassifications } from "./item-data";
import {
  resolveItemProductionCategory,
  type ItemProductionCategory,
  type ItemRecord,
} from "./item-types";

export interface ApprovedInternalPickerInfo {
  pr_numbers: string[];
  total_approved_qty: number;
  latest_due_date?: string | null;
  departments?: string[];
  remarks?: string[];
}

interface ItemPickerModalProps {
  isOpen: boolean;
  items: ItemRecord[];
  isLoading?: boolean;
  alreadySelectedCodes?: string[];
  requiredCategory?: ItemProductionCategory;
  showClassificationBadge?: boolean;
  approvedInternalMap?: Record<number, ApprovedInternalPickerInfo>;
  onAddItems: (selectedItems: ItemRecord[]) => void;
  onClose: () => void;
}

export function ItemPickerModal({
  isOpen,
  items,
  isLoading = false,
  alreadySelectedCodes = [],
  requiredCategory,
  showClassificationBadge = true,
  approvedInternalMap,
  onAddItems,
  onClose,
}: ItemPickerModalProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Categories");
  const [classification, setClassification] = useState("All Classifications");
  const [itemCategoryFilter, setItemCategoryFilter] = useState<string>("All Types");
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(new Set());

  const hasClassifiedItems = useMemo(
    () => items.some((it) => resolveItemProductionCategory(it) !== "Unclassified"),
    [items]
  );

  // Filter items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Exclude already added items
      if (alreadySelectedCodes.includes(item.itemCode)) {
        return false;
      }

      const resolvedCat = resolveItemProductionCategory(item);
      if (requiredCategory && hasClassifiedItems && resolvedCat !== requiredCategory) {
        return false;
      }

      if (!requiredCategory && itemCategoryFilter !== "All Types" && resolvedCat !== itemCategoryFilter) {
        return false;
      }

      if (category !== "All Categories" && item.category !== category) {
        return false;
      }

      if (
        classification !== "All Classifications" &&
        item.classification !== classification
      ) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matches =
          item.itemCode.toLowerCase().includes(q) ||
          item.itemName.toLowerCase().includes(q) ||
          (item.kodeEksternal && item.kodeEksternal.toLowerCase().includes(q)) ||
          item.classification.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [items, alreadySelectedCodes, requiredCategory, hasClassifiedItems, itemCategoryFilter, category, classification, search]);

  // Pagination
  const totalRecords = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedItems = useMemo(() => {
    const startIdx = (safeCurrentPage - 1) * pageSize;
    return filteredItems.slice(startIdx, startIdx + pageSize);
  }, [filteredItems, safeCurrentPage, pageSize]);

  if (!isOpen) return null;

  // Toggle selection for a single row
  const handleToggleRow = (code: string) => {
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  // Select all filtered items
  const handleSelectAll = () => {
    const allCodes = new Set(filteredItems.map((item) => item.itemCode));
    setSelectedCodes(allCodes);
  };

  // Clear all selections
  const handleClearAll = () => {
    setSelectedCodes(new Set());
  };

  // Confirm adding selected items
  const handleConfirmAdd = () => {
    const chosenItems = items.filter((item) => selectedCodes.has(item.itemCode));
    onAddItems(chosenItems);
    setSelectedCodes(new Set());
    onClose();
  };

  return (
    <div className="item-picker-backdrop" onClick={onClose}>
      <div
        className="item-picker-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-picker-title"
      >
        {/* Modal Header */}
        <div className="item-picker-header">
          <div className="item-picker-title-area">
            <h3 id="item-picker-title">Pick Item</h3>
            <span className="item-picker-badge">
              {filteredItems.length} available
            </span>
          </div>
          <button
            type="button"
            className="item-picker-close-btn"
            onClick={onClose}
            aria-label="Close picker"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {/* Filters Toolbar */}
        <div className="item-picker-toolbar">
          <div className="item-picker-search-group">
            <SearchField
              value={search}
              onChange={(val) => {
                setSearch(val);
                setCurrentPage(1);
              }}
              placeholder="Search code, external code, name..."
            />

            <CustomSelect
              className="item-picker-custom-select"
              searchable
              value={classification}
              onChange={(val) => {
                setClassification(val);
                setCurrentPage(1);
              }}
              options={itemClassifications.map((cls) => ({ value: cls, label: cls }))}
            />

            <CustomSelect
              className="item-picker-custom-select"
              searchable
              value={category}
              onChange={(val) => {
                setCategory(val);
                setCurrentPage(1);
              }}
              options={itemCategories.map((cat) => ({ value: cat, label: cat }))}
            />

            {!requiredCategory && (
              <CustomSelect
                className="item-picker-custom-select"
                value={itemCategoryFilter}
                onChange={(val) => {
                  setItemCategoryFilter(val);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "All Types", label: "All Item Types" },
                  { value: "Produksi", label: "Production" },
                  { value: "Non-Produksi", label: "Non-Production" },
                ]}
              />
            )}
          </div>

          <div className="item-picker-actions-group">
            <button
              type="button"
              className="picker-btn picker-btn--select-all"
              onClick={handleSelectAll}
            >
              Select All
            </button>
            <button
              type="button"
              className="picker-btn picker-btn--clear-all"
              onClick={handleClearAll}
            >
              Clear All
            </button>
          </div>
        </div>

        {/* Items Table Container */}
        {requiredCategory && !hasClassifiedItems && items.length > 0 && (
          <div className="item-picker-classification-notice">
            Showing available master items — backend item classification (<code>Production</code> / <code>Non-Production</code>) is not yet populated by the API.
          </div>
        )}
        <div className="item-picker-table-wrapper">
          <table className="data-table item-picker-table">
            <thead>
              <tr>
                <th className="master-col-check">
                  <input
                    type="checkbox"
                    checked={
                      paginatedItems.length > 0 &&
                      paginatedItems.every((item) =>
                        selectedCodes.has(item.itemCode)
                      )
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedCodes((prev) => {
                          const next = new Set(prev);
                          paginatedItems.forEach((i) => next.add(i.itemCode));
                          return next;
                        });
                      } else {
                        setSelectedCodes((prev) => {
                          const next = new Set(prev);
                          paginatedItems.forEach((i) => next.delete(i.itemCode));
                          return next;
                        });
                      }
                    }}
                  />
                </th>
                <th className="master-col-no-sm">No</th>
                <th className="master-col-w135">Code</th>
                <th className="master-col-w120">External Code</th>
                <th className="master-col-mw220">Item Name</th>
                <th className="master-col-w75">Unit</th>
                <th className="master-col-w110">Category</th>
                <th className="master-col-w160">Classification</th>
                {showClassificationBadge && <th className="master-col-mw140">Item Type</th>}
                {approvedInternalMap && <th className="master-col-mw175">PR Internal Ref</th>}
                {approvedInternalMap && <th className="master-col-w140-right">PR Int. Qty</th>}
                <th className="master-col-w100">Brand</th>
                <th className="master-col-w120">Fas / Non Fas</th>
                <th className="master-col-w140-right">Warehouse Stock</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && paginatedItems.length === 0 ? (
                <TableLoadingRow
                  colSpan={10 + (showClassificationBadge ? 1 : 0) + (approvedInternalMap ? 2 : 0)}
                  label="Loading master items..."
                  sublabel="Fetching material catalog records..."
                  skeletonRows={4}
                />
              ) : paginatedItems.length > 0 ? (
                paginatedItems.map((item, index) => {
                  const isChecked = selectedCodes.has(item.itemCode);
                  const rowNumber =
                    (safeCurrentPage - 1) * pageSize + index + 1;
                  return (
                    <tr
                      key={item.id}
                      className={`master-row-clickable ${isChecked ? "row--selected" : ""}`}
                      onClick={() => handleToggleRow(item.itemCode)}
                    >
                      <td
                        className="master-cell-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleRow(item.itemCode)}
                        />
                      </td>
                      <td className="master-cell-no">
                        {rowNumber}
                      </td>
                      <td>
                        <span className="code-pill">{item.itemCode}</span>
                      </td>
                      <td>{item.kodeEksternal || "-"}</td>
                      <td className="master-cell-name">
                        {item.itemName}
                      </td>
                      <td>{item.smallestUnitCode}</td>
                      <td>{item.category || "-"}</td>
                      <td>{item.classification}</td>
                      {showClassificationBadge && (
                        <td>
                          {(() => {
                            const cat = resolveItemProductionCategory(item);
                            const badgeCls =
                              cat === "Produksi"
                                ? "badge--blue"
                                : cat === "Non-Produksi"
                                  ? "badge--orange"
                                  : "badge--gray";
                            const label =
                              cat === "Produksi"
                                ? "Production"
                                : cat === "Non-Produksi"
                                  ? "Non-Production"
                                  : "Unclassified";
                            return <span className={`badge ${badgeCls}`}>{label}</span>;
                          })()}
                        </td>
                      )}
                      {approvedInternalMap && (
                        <td>
                          {(() => {
                            const info = approvedInternalMap[Number(item.id)];
                            if (info?.pr_numbers?.length) {
                              const firstRef = info.pr_numbers[0];
                              const extraCount = info.pr_numbers.length - 1;
                              return (
                                <div
                                  className="pr-ref-cell-group"
                                  title={info.pr_numbers.join(", ")}
                                >
                                  <span className="badge badge--orange">{firstRef}</span>
                                  {extraCount > 0 && (
                                    <span className="badge badge--gray">+{extraCount}</span>
                                  )}
                                </div>
                              );
                            }
                            return "—";
                          })()}
                        </td>
                      )}
                      {approvedInternalMap && (
                        <td className="master-cell-pr-int-qty">
                          {(() => {
                            const info = approvedInternalMap[Number(item.id)];
                            if (info && info.total_approved_qty > 0) {
                              return `${Number(info.total_approved_qty).toFixed(4)} ${item.smallestUnitCode}`;
                            }
                            return "—";
                          })()}
                        </td>
                      )}
                      <td>{item.brand}</td>
                      <td>
                        <span
                          className={`badge ${item.facility === "FASILITAS"
                            ? "badge--purple"
                            : "badge--gray"
                            }`}
                        >
                          {item.facility === "FASILITAS" ? "Facility" : "Non-Facility"}
                        </span>
                      </td>
                      <td
                        className={
                          (item.stock || 0) > 0
                            ? "master-cell-stock-positive"
                            : "master-cell-stock-zero"
                        }
                      >
                        {(item.stock || 0).toFixed(4)} {item.stockUnit || item.smallestUnitCode}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={10 + (showClassificationBadge ? 1 : 0) + (approvedInternalMap ? 2 : 0)}
                    className="empty-table-cell"
                  >
                    <div className="empty">
                      <div className="empty__icon">
                        <Icon name="search" />
                      </div>
                      <strong>No items found</strong>
                      <span>Try adjusting search filters.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Modal Footer */}
        <div className="item-picker-footer">
          <div className="item-picker-footer-left">
            <Pagination
              totalRecords={totalRecords}
              currentPage={safeCurrentPage}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
            />
          </div>
          <div className="item-picker-footer-right">
            <span className="item-picker-selected-summary">
              {selectedCodes.size} item(s) selected
            </span>
            <Button
              variant="primary"
              disabled={selectedCodes.size === 0}
              onClick={handleConfirmAdd}
            >
              Add Item(s)
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ItemPickerModal;
