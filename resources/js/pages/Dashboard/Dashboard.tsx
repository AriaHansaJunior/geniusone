import React, { useState, useMemo, useCallback } from "react";
import { Icon } from "../../components/ui/Icon";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { SearchField } from "../../components/ui/SearchField";
import { Pagination } from "../../components/ui/Pagination";
import { CustomDatePicker } from "../../components/ui/CustomDatePicker";
import { CustomSelect } from "../../components/ui/CustomSelect";
import { apiFetch } from "../../data/api";
import { fetchMasterCurrencies } from "../../data/masterApi";
import { DashboardRateChart } from "./DashboardRateChart";
import { DashboardDocumentAnalytics } from "./DashboardDocumentAnalytics";
import { DashboardStockAlert, type StockAlertSummary } from "./DashboardStockAlert";
import { DashboardPendingApprovals } from "./DashboardPendingApprovals";
import { ErrorBoundary } from "../../components/ui/ErrorBoundary";
import { LoadingBuffer, TableLoadingRow } from "../../components/ui/LoadingBuffer";
import type {
  ExchangeRateRecord,
  RateSortField,
  SortDirection,
} from "./dashboard-rate-types";
import type { ReceiveNoteRecord } from "../Exim/ReceiveNote/receive-note-types";
import type { StockNotificationRecord } from "./StockNotificationMaster/stock-notification-types";

interface DashboardProps {
  onAddNewBufferRule?: () => void;
  onEditBufferRule?: (record: StockNotificationRecord) => void;
  onManageBufferRules?: () => void;
  onNavigatePrCreate?: () => void;
  onNavigatePrInternalDetail?: (identifier: string) => void;
  onNavigateDetail?: (module: "pr" | "po" | "report" | "warehouse", identifier: string) => void;
  onNavigateReceiveNoteDetail?: (rnNumber: string) => void;
  onNavigateRequestMaterialDetail?: (id: string) => void;
  onNavigateTransferStockReturnDetail?: (code: string) => void;
  onNavigateStockTransferDetail?: (code: string) => void;
  onReceiveNotesUpdate?: React.Dispatch<React.SetStateAction<ReceiveNoteRecord[]>>;
}

const mapApiExchangeRateRecord = (r: any, idx: number): ExchangeRateRecord => {
  const buy = r.buyingRate ?? r.buying_rate ?? r.buy_rate ?? r.buyRate ?? null;
  const sell = r.sellingRate ?? r.selling_rate ?? r.sell_rate ?? r.sellRate ?? null;
  const rateVal = r.rate ?? r.middleRate ?? r.middle_rate ?? null;

  return {
    id: String(r.id || `rate-${idx + 1}`),
    no: typeof r.no === "number" ? r.no : idx + 1,
    rateDate: String(r.rateDate || r.rate_date || ""),
    currencyCode: String(r.currencyCode || r.currency_code || ""),
    currencyName: String(r.currencyName || r.currency_name || ""),
    rateType: (r.rateType || r.rate_type || "Bank Indonesia (BI)") as any,
    buyingRate: buy !== null && buy !== undefined && !isNaN(Number(buy)) ? Number(buy) : null,
    sellingRate: sell !== null && sell !== undefined && !isNaN(Number(sell)) ? Number(sell) : null,
    rate: rateVal !== null && rateVal !== undefined && !isNaN(Number(rateVal)) ? Number(rateVal) : null,
    flag: String(
      r.flag ||
      (r.rate_type === "Pajak (KMK)"
        ? "KMK Valuation"
        : String(r.rate_type || "").includes("Bank Indonesia")
          ? "BI Reference"
          : "Commercial Counter")
    ),
    availability: (r.availability || (rateVal !== null ? "Available" : "Unavailable")) as any,
    note: r.note ? String(r.note) : undefined,
  };
};

export function Dashboard({
  onAddNewBufferRule,
  onEditBufferRule,
  onManageBufferRules,
  onNavigatePrCreate,
  onNavigatePrInternalDetail,
  onNavigateDetail,
  onNavigateReceiveNoteDetail,
  onNavigateRequestMaterialDetail,
  onNavigateTransferStockReturnDetail,
  onNavigateStockTransferDetail,
  onReceiveNotesUpdate,
}: DashboardProps = {}) {
  const defaultEndDate = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return today > "2026-10-31" ? today : "2026-10-31";
  }, []);

  // Filter form state
  const [startDate, setStartDate] = useState("2026-10-01");
  const [endDate, setEndDate] = useState(defaultEndDate);
  const [currency, setCurrency] = useState("All Currencies");
  const [rateType, setRateType] = useState("All Rate Types");

  // Applied filter state (updated on Show or Reset)
  const [appliedFilters, setAppliedFilters] = useState({
    startDate: "2026-10-01",
    endDate: defaultEndDate,
    currency: "All Currencies",
    rateType: "All Rate Types",
  });

  // Active view tab: "table" or "chart"
  const [activeTab, setActiveTab] = useState<"table" | "chart">("table");

  // Table search query
  const [search, setSearch] = useState("");
  const [stockAlertSummary, setStockAlertSummary] = useState<StockAlertSummary>({
    totalTriggered: 0,
    criticalCount: 0,
    warningCount: 0,
  });

  const handleScrollToStockAlerts = useCallback(() => {
    const el = document.getElementById("dashboard-stock-alert-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  // Table sorting
  const [sortField, setSortField] = useState<RateSortField>("rateDate");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  // Pagination
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Live feed update state
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notification, setNotification] = useState<{
    type: "error" | "warning" | "success" | "info";
    message: string;
  } | null>(null);

  // Apply filters (Show action)
  const handleApplyFilters = (e?: React.FormEvent | React.MouseEvent) => {
    if (e && typeof e.preventDefault === "function") {
      e.preventDefault();
    }
    try {
      if (startDate && endDate && startDate > endDate) {
        setNotification({
          type: "warning",
          message: "Start Date cannot be later than End Date.",
        });
        return;
      }
      setNotification(null);
      setAppliedFilters({
        startDate,
        endDate,
        currency,
        rateType,
      });
      setCurrentPage(1);
    } catch (err: any) {
      setNotification({
        type: "error",
        message: err?.message || "Failed to apply exchange rate filters.",
      });
    }
  };

  // Reset filters to defaults
  const handleResetFilters = () => {
    setStartDate("2026-10-01");
    setEndDate(defaultEndDate);
    setCurrency("All Currencies");
    setRateType("All Rate Types");
    setAppliedFilters({
      startDate: "2026-10-01",
      endDate: defaultEndDate,
      currency: "All Currencies",
      rateType: "All Rate Types",
    });
    setSearch("");
    setNotification(null);
    setCurrentPage(1);
  };

  // Synchronize the latest Bank Indonesia rates and reload the filtered table.
  const handleSyncBankIndonesiaRates = useCallback(async () => {
    setIsRefreshing(true);
    setNotification({
      type: "info",
      message: "Synchronizing exchange rates from Bank Indonesia...",
    });

    try {
      const syncResponse = await apiFetch("/api/dashboard/exchange-rates/sync", { method: "POST" });
      const syncResult = await syncResponse.json();
      if (!syncResponse.ok || syncResult?.status !== "success") {
        throw new Error(syncResult?.message || "Failed to synchronize exchange rates from Bank Indonesia.");
      }

      const params = new URLSearchParams({
        startDate: appliedFilters.startDate,
        endDate: appliedFilters.endDate,
        currency: appliedFilters.currency,
        rateType: appliedFilters.rateType,
      });
      const ratesResponse = await apiFetch(`/api/dashboard/exchange-rates?${params.toString()}`, { cache: "no-store" });
      const ratesResult = await ratesResponse.json();
      if (!ratesResponse.ok || ratesResult?.status !== "success" || !Array.isArray(ratesResult.data)) {
        throw new Error(ratesResult?.message || "Rates were synchronized but the dashboard table could not be refreshed.");
      }

      const mapped: ExchangeRateRecord[] = ratesResult.data.map((rate: any, idx: number) =>
        mapApiExchangeRateRecord(rate, idx)
      );
      setRateRecords(mapped);
      setCurrenciesList((previous) =>
        Array.from(new Set([...previous, ...mapped.map((rate) => rate.currencyCode).filter(Boolean)]))
      );
      setNotification({
        type: "success",
        message: `${syncResult.message} Dashboard table refreshed.`,
      });
    } catch (err: any) {
      setNotification({
        type: "error",
        message: err?.message || "Failed to synchronize exchange rates from Bank Indonesia.",
      });
    } finally {
      setIsRefreshing(false);
    }
  }, [appliedFilters]);

  const [rateRecords, setRateRecords] = useState<ExchangeRateRecord[]>([]);
  const [isLoadingRates, setIsLoadingRates] = useState(true);
  const [currenciesList, setCurrenciesList] = useState<string[]>(["All Currencies"]);
  const rateTypesList = useMemo(
    () => [
      "All Rate Types",
      "Pajak (KMK)",
      "Bank Indonesia (BI)",
      "Commercial Bank (Counter)",
    ],
    []
  );

  React.useEffect(() => {
    let isMounted = true;
    fetchMasterCurrencies().then((currs) => {
      if (isMounted && Array.isArray(currs) && currs.length > 0) {
        const codes = Array.from(new Set(currs.map((c) => c.currencyCode).filter(Boolean)));
        setCurrenciesList(["All Currencies", ...codes]);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  React.useEffect(() => {
    let isMounted = true;
    setIsLoadingRates(true);
    const params = new URLSearchParams({
      startDate: appliedFilters.startDate,
      endDate: appliedFilters.endDate,
      currency: appliedFilters.currency,
      rateType: appliedFilters.rateType,
    });

    apiFetch(`/api/dashboard/exchange-rates?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (!isMounted) return;
        if (json?.status === "success" && Array.isArray(json.data)) {
          const mapped: ExchangeRateRecord[] = json.data.map((r: any, idx: number) =>
            mapApiExchangeRateRecord(r, idx)
          );
          setRateRecords(mapped);
          setCurrenciesList((prev) => {
            if (prev.length > 1) return prev;
            const codes = Array.from(new Set(mapped.map((m) => m.currencyCode).filter(Boolean)));
            return ["All Currencies", ...codes];
          });
        }
      })
      .catch((err) => {
        console.warn("[GeniusOne Exchange Rate] Network error:", err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingRates(false);
      });

    return () => {
      isMounted = false;
    };
  }, [appliedFilters]);

  // Filter records based on appliedFilters and search
  const filteredRecords = useMemo(() => {
    return rateRecords.filter((rec) => {
      // Currency filter
      if (
        appliedFilters.currency !== "All Currencies" &&
        rec.currencyCode !== appliedFilters.currency
      ) {
        return false;
      }

      // Rate Type filter
      if (
        appliedFilters.rateType !== "All Rate Types" &&
        rec.rateType !== appliedFilters.rateType &&
        !String(rec.rateType || "").toLowerCase().includes(appliedFilters.rateType.toLowerCase().replace(/[\(\)]/g, "").trim()) &&
        !appliedFilters.rateType.toLowerCase().includes(String(rec.rateType || "").toLowerCase().replace(/[\(\)]/g, "").trim())
      ) {
        return false;
      }

      // Date range filter
      if (appliedFilters.startDate && rec.rateDate < appliedFilters.startDate) {
        return false;
      }
      if (appliedFilters.endDate && rec.rateDate > appliedFilters.endDate) {
        return false;
      }

      // Search query filter
      if (search.trim()) {
        const query = search.toLowerCase().trim();
        const matchesCode = (rec.currencyCode || "").toLowerCase().includes(query);
        const matchesName = (rec.currencyName || "").toLowerCase().includes(query);
        const matchesType = (rec.rateType || "").toLowerCase().includes(query);
        const matchesFlag = (rec.flag || "").toLowerCase().includes(query);
        const matchesDate = (rec.rateDate || "").includes(query);
        if (
          !matchesCode &&
          !matchesName &&
          !matchesType &&
          !matchesFlag &&
          !matchesDate
        ) {
          return false;
        }
      }

      return true;
    });
  }, [rateRecords, appliedFilters, search]);

  // Sort records
  const sortedRecords = useMemo(() => {
    if (sortDirection === "none") return filteredRecords;

    return [...filteredRecords].sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];

      // Handle null numeric values
      if (valA === null || valA === undefined) valA = -Infinity;
      if (valB === null || valB === undefined) valB = -Infinity;

      if (typeof valA === "string") {
        return sortDirection === "asc"
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      }

      return sortDirection === "asc" ? valA - valB : valB - valA;
    });
  }, [filteredRecords, sortField, sortDirection]);

  // Toggle sort on column click
  const handleSort = (field: RateSortField) => {
    if (sortField === field) {
      if (sortDirection === "asc") setSortDirection("desc");
      else if (sortDirection === "desc") setSortDirection("none");
      else setSortDirection("asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  // Pagination calculation
  const totalRecords = sortedRecords.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedRecords = useMemo(() => {
    const startIdx = (safeCurrentPage - 1) * pageSize;
    return sortedRecords.slice(startIdx, startIdx + pageSize);
  }, [sortedRecords, safeCurrentPage, pageSize]);

  return (
    <div className="dashboard-view">
      {/* Top Low-Stock Buffer Notification Banner */}
      <DashboardDocumentAnalytics
        onNavigateDetail={onNavigateDetail}
        onNavigatePrInternalDetail={onNavigatePrInternalDetail}
        onNavigateReceiveNoteDetail={onNavigateReceiveNoteDetail}
        onNavigateRequestMaterialDetail={onNavigateRequestMaterialDetail}
        onNavigateTransferStockReturnDetail={onNavigateTransferStockReturnDetail}
        onNavigateStockTransferDetail={onNavigateStockTransferDetail}
      />

      {stockAlertSummary.totalTriggered > 0 && (
        <div
          className={`dashboard-low-stock-notice ${stockAlertSummary.criticalCount > 0 ? "dashboard-low-stock-notice--critical" : ""
            }`}
          role="status"
        >
          <div className="dashboard-low-stock-notice__info">
            <span className="dashboard-low-stock-notice__icon">
              <Icon name="alertTriangle" size={18} />
            </span>
            <div>
              <p className="dashboard-low-stock-notice__title">
                Low Stock Buffer Notification ({stockAlertSummary.totalTriggered}{" "}
                {stockAlertSummary.totalTriggered === 1 ? "Item" : "Items"})
              </p>
              <p className="dashboard-low-stock-notice__desc">
                {stockAlertSummary.criticalCount > 0
                  ? `${stockAlertSummary.criticalCount} critical item(s) need immediate restock`
                  : `${stockAlertSummary.firstItemName || "Inventory item"} has reached its buffer threshold`}
                . Configure buffer quantities or review alerts below.
              </p>
            </div>
          </div>
          <div className="dashboard-low-stock-notice__actions">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleScrollToStockAlerts}
            >
              View Stock Alerts
            </Button>
            {onAddNewBufferRule && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={onAddNewBufferRule}
              >
                Add New Buffer
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Pending Approvals Shortcut Widget (Placed at top as requested) */}
      <DashboardPendingApprovals
        onNavigateDetail={onNavigateDetail}
        onNavigateReceiveNoteDetail={onNavigateReceiveNoteDetail}
        onNavigateRequestMaterialDetail={onNavigateRequestMaterialDetail}
        onNavigateTransferStockReturnDetail={onNavigateTransferStockReturnDetail}
        onReceiveNotesUpdate={onReceiveNotesUpdate}
      />

      {/* Stock Buffer Alert & Low Inventory Reminders */}
      <DashboardStockAlert
        onAddNewRule={onAddNewBufferRule}
        onEditRule={onEditBufferRule}
        onManageRules={onManageBufferRules}
        onNavigatePrCreate={onNavigatePrCreate}
        onAlertSummaryChange={setStockAlertSummary}
      />

      {/* Exchange Rates Master Card */}
      <ErrorBoundary fallbackTitle="Exchange Rates View Error" onReset={handleResetFilters}>
        <div className="dashboard-rate-card">
          {/* Card Header with Refresh Action */}
          <div className="dashboard-rate-card__header">
            <div className="dashboard-rate-card__title">
              <Icon name="globe" size={17} />
              <span>Exchange Rates</span>
            </div>

            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <Button
                className="button-live-feed"
                onClick={handleSyncBankIndonesiaRates}
                disabled={isRefreshing}
              >
                {isRefreshing ? "Syncing BI Rates..." : "Sync BI Rates"}
              </Button>
            </div>
          </div>

          {/* GeniusOne Custom Notification Banner */}
          {notification && (
            <div
              style={{
                padding: "10px 16px",
                background:
                  notification.type === "error"
                    ? "#fef2f2"
                    : notification.type === "warning"
                      ? "#fffbeb"
                      : "#eff6ff",
                borderBottom: `1px solid ${notification.type === "error"
                  ? "#fecaca"
                  : notification.type === "warning"
                    ? "#fde68a"
                    : "#bfdbfe"
                  }`,
                color:
                  notification.type === "error"
                    ? "#b91c1c"
                    : notification.type === "warning"
                      ? "#92400e"
                      : "#1e40af",
                fontSize: "12px",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Icon
                  name={notification.type === "error" ? "alertTriangle" : "info"}
                  size={14}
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
                  fontSize: "15px",
                  color: "inherit",
                }}
                title="Dismiss"
              >
                ×
              </button>
            </div>
          )}

          {/* Filter Bar with Date Range, Currency, Rate Type, Show, Reset */}
          <form onSubmit={handleApplyFilters} className="dashboard-filters-bar">
            <div className="dashboard-filters-grid">
              {/* Start Date (Tanggal Awal) */}
              <div className="master-form-group">
                <label className="master-form-label">Start Date</label>
                <CustomDatePicker
                  value={startDate}
                  onChange={(val) => setStartDate(val)}
                  placeholder="DD/MM/YYYY"
                />
              </div>

              {/* End Date (Tanggal Akhir) */}
              <div className="master-form-group">
                <label className="master-form-label">End Date</label>
                <CustomDatePicker
                  value={endDate}
                  onChange={(val) => setEndDate(val)}
                  placeholder="DD/MM/YYYY"
                />
              </div>

              {/* Currency (Valuta) */}
              <div className="master-form-group">
                <label className="master-form-label">Currency</label>
                <CustomSelect
                  searchable
                  value={currency}
                  onChange={(val) => setCurrency(val)}
                  options={currenciesList}
                />
              </div>

              {/* Rate Type (Tipe Rate) */}
              <div className="master-form-group">
                <label className="master-form-label">Rate Type</label>
                <CustomSelect
                  value={rateType}
                  onChange={(val) => setRateType(val)}
                  options={rateTypesList}
                />
              </div>

              {/* Action Buttons: Show & Reset */}
              <div className="dashboard-filters-actions">
                <Button
                  type="submit"
                  variant="primary"
                  onClick={handleApplyFilters}
                >
                  Show
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={handleResetFilters}
                >
                  Reset
                </Button>
              </div>
            </div>
          </form>

          {/* Table & Chart Tabs with Integrated Search */}
          <div className="dashboard-tabs">
            <div className="dashboard-tabs__list">
              <button
                type="button"
                className={`dashboard-tab ${activeTab === "table" ? "dashboard-tab--active" : ""
                  }`}
                onClick={() => setActiveTab("table")}
              >
                <span>Table</span>
                <span className="dashboard-tab__pill">{filteredRecords.length}</span>
              </button>
              <button
                type="button"
                className={`dashboard-tab ${activeTab === "chart" ? "dashboard-tab--active" : ""
                  }`}
                onClick={() => setActiveTab("chart")}
              >
                <span>Chart</span>
              </button>
            </div>

            {activeTab === "table" && (
              <div className="dashboard-tabs__search">
                <SearchField
                  value={search}
                  onChange={(val) => {
                    setSearch(val);
                    setCurrentPage(1);
                  }}
                  placeholder="Search currency, rate type, flag..."
                />
              </div>
            )}
          </div>

          {/* Tab Content */}
          {activeTab === "table" ? (
            <>
              {/* Table Wrapper with Fixed Layout */}
              <div className="dashboard-rate-table-wrapper">
                <table className="dashboard-rate-table">
                  <colgroup>
                    <col style={{ width: "48px" }} />
                    <col style={{ width: "115px" }} />
                    <col style={{ width: "190px" }} />
                    <col style={{ width: "190px" }} />
                    <col style={{ width: "125px" }} />
                    <col style={{ width: "125px" }} />
                    <col style={{ width: "125px" }} />
                    <col style={{ width: "150px" }} />
                    <col style={{ width: "110px" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th style={{ width: "48px", textAlign: "center" }}>No.</th>
                      <th
                        style={{ width: "115px" }}
                        className="sortable"
                        onClick={() => handleSort("rateDate")}
                      >
                        Rate Date{" "}
                        {sortField === "rateDate" &&
                          (sortDirection === "asc" ? "↑" : sortDirection === "desc" ? "↓" : "")}
                      </th>
                      <th
                        style={{ width: "190px" }}
                        className="sortable"
                        onClick={() => handleSort("currencyCode")}
                      >
                        Currency{" "}
                        {sortField === "currencyCode" &&
                          (sortDirection === "asc" ? "↑" : sortDirection === "desc" ? "↓" : "")}
                      </th>
                      <th
                        style={{ width: "190px" }}
                        className="sortable"
                        onClick={() => handleSort("rateType")}
                      >
                        Rate Type{" "}
                        {sortField === "rateType" &&
                          (sortDirection === "asc" ? "↑" : sortDirection === "desc" ? "↓" : "")}
                      </th>
                      <th
                        style={{ width: "125px" }}
                        className="numeric sortable"
                        onClick={() => handleSort("buyingRate")}
                      >
                        Buying Rate{" "}
                        {sortField === "buyingRate" &&
                          (sortDirection === "asc" ? "↑" : sortDirection === "desc" ? "↓" : "")}
                      </th>
                      <th
                        style={{ width: "125px" }}
                        className="numeric sortable"
                        onClick={() => handleSort("sellingRate")}
                      >
                        Selling Rate{" "}
                        {sortField === "sellingRate" &&
                          (sortDirection === "asc" ? "↑" : sortDirection === "desc" ? "↓" : "")}
                      </th>
                      <th
                        style={{ width: "125px" }}
                        className="numeric sortable"
                        onClick={() => handleSort("rate")}
                      >
                        Rate{" "}
                        {sortField === "rate" &&
                          (sortDirection === "asc" ? "↑" : sortDirection === "desc" ? "↓" : "")}
                      </th>
                      <th style={{ width: "150px" }}>Flag / Source</th>
                      <th style={{ width: "110px", textAlign: "center" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoadingRates && paginatedRecords.length === 0 ? (
                      <TableLoadingRow
                        colSpan={9}
                        label="Loading Exchange Rates..."
                        sublabel="Retrieving BI, KMK, and counter exchange rates..."
                      />
                    ) : paginatedRecords.length > 0 ? (
                      paginatedRecords.map((item, index) => {
                        const rowNumber =
                          (safeCurrentPage - 1) * pageSize + index + 1;
                        return (
                          <tr key={item.id}>
                            <td
                              style={{
                                textAlign: "center",
                                color: "var(--muted)",
                                fontWeight: 600,
                              }}
                            >
                              {rowNumber}
                            </td>
                            <td>
                              <strong>{item.rateDate}</strong>
                            </td>
                            <td>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                  flexWrap: "wrap",
                                }}
                              >
                                <span className="code-pill">
                                  {item.currencyCode}
                                </span>
                                <span
                                  style={{
                                    fontSize: "11px",
                                    color: "var(--muted)",
                                    lineHeight: 1.35,
                                    wordBreak: "break-word",
                                  }}
                                >
                                  {item.currencyName}
                                </span>
                              </div>
                            </td>
                            <td>
                              <Badge tone="purple">{item.rateType || "Bank Indonesia"}</Badge>
                            </td>
                            <td className="numeric">
                              {item.buyingRate != null && !isNaN(Number(item.buyingRate)) ? (
                                <span className="rate-value">
                                  {Number(item.buyingRate).toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              ) : (
                                <span className="rate-unavailable">Unavailable</span>
                              )}
                            </td>
                            <td className="numeric">
                              {item.sellingRate != null && !isNaN(Number(item.sellingRate)) ? (
                                <span className="rate-value">
                                  {Number(item.sellingRate).toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              ) : (
                                <span className="rate-unavailable">Unavailable</span>
                              )}
                            </td>
                            <td className="numeric">
                              {item.rate != null && !isNaN(Number(item.rate)) ? (
                                <span className="rate-value--highlight">
                                  {Number(item.rate).toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              ) : (
                                <span className="rate-unavailable">Unavailable</span>
                              )}
                            </td>
                            <td>
                              <span
                                style={{
                                  fontSize: "11px",
                                  color: "var(--ink)",
                                  fontWeight: 600,
                                }}
                              >
                                {item.flag || "—"}
                              </span>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              {item.availability === "Available" ? (
                                <Badge tone="green">Available</Badge>
                              ) : (
                                <Badge tone="gray">{item.availability || "Pending Feed"}</Badge>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={9}
                          style={{ textAlign: "center", padding: "40px 16px" }}
                        >
                          <div className="empty">
                            <div className="empty__icon">
                              <Icon name="search" />
                            </div>
                            <strong>No exchange rate records found</strong>
                            <span>
                              Try adjusting your date range, currency, or rate type
                              filters.
                            </span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls below the table */}
              <Pagination
                totalRecords={totalRecords}
                currentPage={safeCurrentPage}
                pageSize={pageSize}
                onPageChange={(p) => setCurrentPage(p)}
                onPageSizeChange={(s) => {
                  setPageSize(s);
                  setCurrentPage(1);
                }}
              />
            </>
          ) : (
            /* Chart Tab View */
            <DashboardRateChart records={filteredRecords} />
          )}

          {/* Card Footer with Transparency & Source Info */}
          <div className="dashboard-rate-card__footer">
            <div className="dashboard-rate-source-info">
              <Icon name="alertTriangle" size={15} />
              <div>
                <strong>
                  Data Source: Bank Indonesia (BI JISDOR/Transaksi) &amp;
                  Kementerian Keuangan (KMK Tax Rates)
                </strong>
                <p>
                  In strict compliance with data integrity policies, live rate
                  values are displayed solely from verified benchmarks. Real-time
                  automatic external streaming requires server-side proxy
                  integration (scheduled for the backend milestone) to resolve
                  browser CORS security policies. Missing rates are not
                  fabricated.
                </p>
              </div>
            </div>
          </div>
        </div>
      </ErrorBoundary>
    </div>
  );
}

export default Dashboard;
