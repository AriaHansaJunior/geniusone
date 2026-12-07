import React, { useState, useEffect } from "react";
import { Icon } from "../../components/ui/Icon";
import { LoadingBuffer } from "../../components/ui/LoadingBuffer";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import type { StockNotificationRecord } from "./StockNotificationMaster/stock-notification-types";
import { fetchDashboardStockAlertsApi } from "../../data/operationsAndDashboardApi";

export interface StockAlertSummary {
  totalTriggered: number;
  criticalCount: number;
  warningCount: number;
  firstItemName?: string;
}

interface DashboardStockAlertProps {
  onAddNewRule?: () => void;
  onEditRule?: (record: StockNotificationRecord) => void;
  onManageRules?: () => void;
  onNavigatePrCreate?: () => void;
  onAlertSummaryChange?: (summary: StockAlertSummary) => void;
}

function isRuleTriggered(item: StockNotificationRecord): boolean {
  if (item.isTriggered !== undefined) return item.isTriggered;
  if (item.status !== "Active") return false;
  if (item.itemCode === "-" && item.itemName === "-") return false;
  return item.triggerCondition === "Stock < Buffer"
    ? item.currentStock < item.bufferQuantity
    : item.currentStock <= item.bufferQuantity;
}

function isRuleCritical(item: StockNotificationRecord): boolean {
  return item.currentStock <= Math.floor(item.bufferQuantity / 2);
}

export function DashboardStockAlert({
  onAddNewRule,
  onEditRule,
  onManageRules,
  onNavigatePrCreate,
  onAlertSummaryChange,
}: DashboardStockAlertProps) {
  const [records, setRecords] = useState<StockNotificationRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    let isMounted = true;
    fetchDashboardStockAlertsApi()
      .then((data) => {
        if (isMounted && Array.isArray(data)) {
          setRecords(data);
        }
      })
      .catch((error) => {
        console.warn("[Dashboard Stock Alerts] Failed to load active stock rules:", error);
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const triggeredItems = records.filter(isRuleTriggered);

  const criticalCount = triggeredItems.filter(isRuleCritical).length;
  const warningCount = triggeredItems.length - criticalCount;
  const safeCount = records.filter(
    (item) => item.status === "Active" && !isRuleTriggered(item) && (item.itemCode !== "-" || item.itemName !== "-")
  ).length;

  const hasAlerts = !isLoading && triggeredItems.length > 0;

  useEffect(() => {
    if (!isLoading && onAlertSummaryChange) {
      onAlertSummaryChange({
        totalTriggered: triggeredItems.length,
        criticalCount,
        warningCount,
        firstItemName: triggeredItems[0]?.itemName,
      });
    }
  }, [isLoading, triggeredItems, criticalCount, warningCount, onAlertSummaryChange]);

  return (
    <div
      id="dashboard-stock-alert-section"
      className="dashboard-stock-alert-card"
      style={{
        background: "var(--white)",
        border: "1px solid var(--line)",
        borderRadius: "var(--radius-sm)",
        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)",
        overflow: "hidden",
        width: "100%",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Alert Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 18px",
          background: hasAlerts ? "#fffbeb" : "#f8fafc",
          borderBottom: hasAlerts ? "1px solid #fde68a" : "1px solid var(--line)",
          flexWrap: "wrap",
          gap: "10px",
          minWidth: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0, flex: "1 1 auto" }}>
          <div
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "6px",
              background: hasAlerts ? "#fef3c7" : "#ecfdf5",
              color: hasAlerts ? "#d97706" : "#16a34a",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <Icon name={hasAlerts ? "alertTriangle" : "checkCircle"} size={18} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span
                style={{
                  fontSize: "14px",
                  fontWeight: 800,
                  color: hasAlerts ? "#92400e" : "var(--ink)",
                  whiteSpace: "nowrap",
                }}
              >
                Stock Buffer Alerts
              </span>
              {hasAlerts && (
                <Badge tone="orange">{triggeredItems.length} Low Stock</Badge>
              )}
              {!isLoading && criticalCount > 0 && (
                <Badge tone="red">{criticalCount} Critical</Badge>
              )}
            </div>
            <p
              style={{
                margin: "2px 0 0",
                fontSize: "11.5px",
                color: hasAlerts ? "#b45309" : "var(--muted)",
              }}
            >
              Automated reminders triggered when stock falls below buffer thresholds.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0, flexWrap: "wrap" }}>
          {onManageRules && (
            <Button
              className="button-stock-notification"
              onClick={onManageRules}
            >
              Stock Notification
            </Button>
          )}

          {onAddNewRule && (
            <Button
              variant="primary"
              onClick={onAddNewRule}
            >
              Add New
            </Button>
          )}

          <Button
            type="button"
            variant="warning"
            size="sm"
            onClick={() => setIsCollapsed(!isCollapsed)}
            title={isCollapsed ? "Expand alert panel" : "Collapse alert panel"}
          >
            {isCollapsed ? "Show" : "Hide"}
          </Button>
        </div>
      </div>

      {/* Body Content */}
      {!isCollapsed && (
        <div
          style={{
            padding: "14px 18px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            minWidth: 0,
            width: "100%",
            boxSizing: "border-box",
          }}
        >
          {isLoading ? (
            <LoadingBuffer
              variant="inline"
              label="Loading stock buffer alerts..."
            />
          ) : triggeredItems.length === 0 ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                padding: "20px 16px",
                color: "var(--green-700)",
                background: "#f8fafc",
                border: "1px solid var(--line)",
                borderRadius: "var(--radius-sm)",
              }}
            >
              <Icon name="checkCircle" size={16} />
              <span style={{ fontWeight: 600 }}>No items have critically low stock</span>
            </div>
          ) : (
            <>
              {/* Quick Metrics Bar */}
              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  flexWrap: "wrap",
                  alignItems: "center",
                  minWidth: 0,
                }}
              >
                {criticalCount > 0 && (
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "4px 10px",
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      borderRadius: "4px",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      color: "#991b1b",
                    }}
                  >
                    <span>Critical Shortage:</span>
                    <strong>{criticalCount} Items</strong>
                  </div>
                )}

                {warningCount > 0 && (
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "4px 10px",
                      background: "#fffbeb",
                      border: "1px solid #fde68a",
                      borderRadius: "4px",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      color: "#92400e",
                    }}
                  >
                    <span>Low Buffer:</span>
                    <strong>{warningCount} Items</strong>
                  </div>
                )}

                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 10px",
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: "4px",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    color: "#166534",
                  }}
                >
                  <span>Safe Stock:</span>
                  <strong>{safeCount} Items</strong>
                </div>
              </div>

              {/* Low Stock Table */}
              <div
                className="table-frame"
                style={{
                  border: "1px solid var(--line)",
                  borderRadius: "var(--radius-sm)",
                  overflow: "hidden",
                  width: "100%",
                  minWidth: 0,
                }}
              >
                <div className="table-scroll">
                  <table className="data-table" style={{ width: "100%", minWidth: "960px", margin: 0 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc" }}>
                        <th style={{ width: "45px", textAlign: "center" }}>No</th>
                        <th style={{ width: "120px" }}>Item Code</th>
                        <th style={{ minWidth: "160px" }}>Item Description</th>
                        <th style={{ width: "120px" }}>Category</th>
                        <th style={{ width: "95px", textAlign: "right" }}>Current Stock</th>
                        <th style={{ width: "105px", textAlign: "right" }}>Buffer Threshold</th>
                        <th style={{ width: "80px", textAlign: "right" }}>Deficit</th>
                        <th style={{ width: "95px", textAlign: "center" }}>Severity</th>
                        <th style={{ width: "145px", textAlign: "center" }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {triggeredItems.map((item, idx) => {
                        const deficit = Math.max(0, item.bufferQuantity - item.currentStock);
                        const isCritical = isRuleCritical(item);

                        return (
                          <tr key={item.id}>
                            <td style={{ textAlign: "center", color: "var(--muted)", fontWeight: 600 }}>
                              {idx + 1}
                            </td>
                            <td>
                              <span className="code-pill">{item.itemCode}</span>
                            </td>
                            <td>
                              <strong style={{ fontSize: "12.5px" }}>{item.itemName}</strong>
                              {item.notes && (
                                <div style={{ fontSize: "11px", color: "var(--muted)" }}>
                                  {item.notes}
                                </div>
                              )}
                            </td>
                            <td>
                              <span style={{ fontSize: "11.5px", color: "var(--ink-soft)" }}>
                                {item.category}
                              </span>
                            </td>
                            <td style={{ textAlign: "right", fontWeight: 700, color: "#dc2626" }}>
                              {item.currentStock.toLocaleString("en-US")} {item.unit}
                            </td>
                            <td style={{ textAlign: "right", fontWeight: 700, color: "var(--blue-600)" }}>
                              {item.bufferQuantity.toLocaleString("en-US")} {item.unit}
                            </td>
                            <td style={{ textAlign: "right", fontWeight: 600, color: "#b91c1c" }}>
                              {deficit > 0 ? `-${deficit} ${item.unit}` : `0 ${item.unit}`}
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <Badge tone={isCritical ? "red" : "orange"}>
                                {isCritical ? "Critical" : "Low Stock"}
                              </Badge>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <div className="dashboard-stock-action-row">
                                {onEditRule && (
                                  <button
                                    type="button"
                                    onClick={() => onEditRule(item)}
                                    className="dashboard-stock-action-btn dashboard-stock-action-btn--adjust"
                                    title="Adjust buffer threshold quantity for this item"
                                  >
                                    Adjust
                                  </button>
                                )}
                                {onNavigatePrCreate ? (
                                  <button
                                    type="button"
                                    onClick={onNavigatePrCreate}
                                    className="dashboard-stock-action-btn"
                                    title="Create Purchase Requisition for this item"
                                  >
                                    Reorder
                                  </button>
                                ) : (
                                  !onEditRule && (
                                    <span style={{ fontSize: "11px", color: "var(--muted)" }}>
                                      Pending PR
                                    </span>
                                  )
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default DashboardStockAlert;
