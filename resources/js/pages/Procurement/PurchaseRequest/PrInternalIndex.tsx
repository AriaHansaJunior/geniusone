import { useEffect, useMemo, useState } from "react";
import { loadXlsxModule } from "../../../utils/xlsxExport";
import { Button } from "../../../components/ui/Button";
import { SearchField } from "../../../components/ui/SearchField";
import { DataTable } from "../../../components/ui/DataTable";
import { CustomDatePicker } from "../../../components/ui/CustomDatePicker";
import { FilterPanel } from "../../../components/common/FilterPanel";
import { Icon } from "../../../components/ui/Icon";
import { listColumns } from "../../../config/listColumns";
import { fetchList } from "../../../data/api";
import { useAuthPermission } from "../../../context/AuthPermissionContext";
import { useNotification } from "../../../context/NotificationContext";
import type { TableRow } from "../../../types";

interface PrInternalIndexProps {
  onDetail: (row: TableRow) => void;
  onCreate?: () => void;
}

interface PRInternalFilters {
  dateRange: string;
  startDate?: string;
  endDate?: string;
  status: string;
  section: string;
  supplierItem: string;
}

const initialFilters: PRInternalFilters = {
  dateRange: "all",
  startDate: "",
  endDate: "",
  status: "all",
  section: "all",
  supplierItem: "",
};

function isInternalPrRow(row: TableRow): boolean {
  const rawType = String(
    (row as any).pr_type ||
      (row as any).prType ||
      (row as any).requisition_type ||
      (row as any).pr_category ||
      ""
  )
    .trim()
    .toLowerCase();
  if ((row as any).is_internal === true) return true;
  if (!rawType) return false;
  return rawType.includes("internal") || rawType.includes("non-prod") || rawType.includes("non_prod");
}

function parseRowDate(dateStr?: string): Date | null {
  if (!dateStr || dateStr === "-" || dateStr === "—") return null;
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) return d;

  const months: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };
  const parts = dateStr.trim().split(/[-/\s]+/);
  if (parts.length === 3) {
    const p0 = parts[0].toLowerCase();
    const p1 = parts[1].toLowerCase();
    const p2 = parts[2].toLowerCase();
    if (months[p1] !== undefined) {
      const day = parseInt(p0, 10);
      const year = parseInt(p2, 10);
      if (!isNaN(day) && !isNaN(year)) return new Date(year, months[p1], day);
    }
    if (p0.length === 4) {
      const year = parseInt(p0, 10);
      const month = parseInt(p1, 10) - 1;
      const day = parseInt(p2, 10);
      if (!isNaN(year) && !isNaN(month) && !isNaN(day)) return new Date(year, month, day);
    }
    const day = parseInt(p0, 10);
    const month = parseInt(p1, 10) - 1;
    const year = parseInt(p2, 10);
    if (!isNaN(day) && !isNaN(month) && !isNaN(year)) return new Date(year, month, day);
  }
  return null;
}

export function PrInternalIndex({ onDetail, onCreate }: PrInternalIndexProps) {
  const columns = listColumns.pr;
  const { can, canAccessSidebarItem } = useAuthPermission();
  const canCreatePr = canAccessSidebarItem("pr-internal") && can("purchase_requisition", "create");
  const { notifyError } = useNotification();

  const [rows, setRows] = useState<TableRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterInputs, setFilterInputs] = useState<PRInternalFilters>(initialFilters);
  const [searchInput, setSearchInput] = useState("");
  const [appliedFilters, setAppliedFilters] = useState<PRInternalFilters>(initialFilters);
  const [appliedSearch, setAppliedSearch] = useState("");

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    fetchList("pr")
      .then((res) => {
        if (!isMounted || !res) return;
        const internalRows = res.rows
          .filter(isInternalPrRow)
          .map((row, idx) => ({ ...row, no: idx + 1 }));
        setRows(internalRows);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleFilterChange = (field: keyof PRInternalFilters, value: string) => {
    setFilterInputs((prev) => ({ ...prev, [field]: value }));
  };

  const handleApplyFilters = () => {
    setAppliedFilters(filterInputs);
    setAppliedSearch(searchInput);
  };

  const handleResetFilters = () => {
    setFilterInputs(initialFilters);
    setSearchInput("");
    setAppliedFilters(initialFilters);
    setAppliedSearch("");
  };

  const uniqueSections = useMemo(() => {
    const depts = new Set<string>();
    rows.forEach((r) => {
      const dept = String(r._rawDept || r.deptRequest || "").trim();
      if (dept && dept !== "-" && dept !== "—") depts.add(dept);
    });
    return Array.from(depts).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return rows.filter((row) => {
      const q = appliedSearch.trim().toLowerCase();
      const rawText = String(row._search || `${row.prNumber} ${row.deptRequest} ${row.remark}`).toLowerCase();
      if (q && !rawText.includes(q)) return false;

      if (appliedFilters.status !== "all") {
        const rowStatus = String(row._rawStatus || row.status || "").toLowerCase();
        if (appliedFilters.status === "draft" && !rowStatus.includes("draft")) return false;
        if (appliedFilters.status === "waiting" && !rowStatus.includes("waiting")) return false;
        if (appliedFilters.status === "approved" && !rowStatus.includes("approved")) return false;
        if (appliedFilters.status === "rejected" && !rowStatus.includes("reject")) return false;
        if (appliedFilters.status === "closed" && !rowStatus.includes("clos")) return false;
      }

      if (appliedFilters.section !== "all") {
        const rowDept = String(row._rawDept || row.deptRequest || "").trim();
        if (rowDept !== appliedFilters.section) return false;
      }

      if (appliedFilters.supplierItem.trim()) {
        const sq = appliedFilters.supplierItem.trim().toLowerCase();
        if (!rawText.includes(sq)) return false;
      }

      if (appliedFilters.dateRange !== "all") {
        const rowDate = parseRowDate(row._rawDate || row.date);
        if (!rowDate) return false;
        rowDate.setHours(0, 0, 0, 0);
        if (appliedFilters.dateRange === "today" && rowDate.getTime() !== today.getTime()) return false;
        if (appliedFilters.dateRange === "7days") {
          const minDate = new Date(today);
          minDate.setDate(today.getDate() - 7);
          if (rowDate < minDate) return false;
        }
        if (appliedFilters.dateRange === "30days") {
          const minDate = new Date(today);
          minDate.setDate(today.getDate() - 30);
          if (rowDate < minDate) return false;
        }
        if (appliedFilters.dateRange === "custom") {
          if (appliedFilters.startDate) {
            const sd = parseRowDate(appliedFilters.startDate);
            if (sd) {
              sd.setHours(0, 0, 0, 0);
              if (rowDate < sd) return false;
            }
          }
          if (appliedFilters.endDate) {
            const ed = parseRowDate(appliedFilters.endDate);
            if (ed) {
              ed.setHours(23, 59, 59, 999);
              if (rowDate > ed) return false;
            }
          }
        }
      }

      return true;
    });
  }, [rows, appliedFilters, appliedSearch]);

  const handleExportXLSX = async () => {
    try {
      const XLSX = await loadXlsxModule();
      const headers = [
        "No",
        "PR Internal Number",
        "Date",
        "Due Date",
        "Department",
        "Total Item",
        "Total Quantity",
        "Remark",
        "Status",
        "Requested By",
      ];
      const exportRows = filtered.map((r, idx) => [
        idx + 1,
        r.prNumber || "-",
        r.date || "-",
        r.dueDate || "-",
        r.deptRequest || "-",
        r.totalItem ?? 0,
        r.totalQuantity ?? 0,
        r.remark || "-",
        r.status || "-",
        r.createdBy || "-",
      ]);
      const ws = XLSX.utils.aoa_to_sheet([headers, ...exportRows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "PR Internal");
      XLSX.writeFile(wb, `PR_Internal_Export_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (err) {
      notifyError("Export Failed", err);
    }
  };

  return (
    <>
      <section className="panel filter-panel">
        <div className="panel__heading">
          <div>
            <strong>Filter PR Internal</strong>
          </div>
          <Button variant="ghost" onClick={handleResetFilters}>
            Reset filters
          </Button>
        </div>

        <FilterPanel
          page="pr"
          filters={filterInputs}
          onFilterChange={(key, val) => handleFilterChange(key as keyof PRInternalFilters, val)}
        />

        {filterInputs.dateRange === "custom" && (
          <div className="tx-items-toolbar">
            <div className="tx-items-toolbar__left">
              <label className="master-form-label">From</label>
              <CustomDatePicker
                value={filterInputs.startDate || ""}
                onChange={(val) => handleFilterChange("startDate", val)}
              />
              <label className="master-form-label">To</label>
              <CustomDatePicker
                value={filterInputs.endDate || ""}
                onChange={(val) => handleFilterChange("endDate", val)}
              />
            </div>
          </div>
        )}

        <div className="filter-actions">
          <SearchField
            value={searchInput}
            onChange={(val) => {
              setSearchInput(val);
              setAppliedSearch(val);
            }}
            placeholder="Search PR Internal number, department, item..."
          />
          <Button onClick={handleApplyFilters}>Apply filters</Button>
        </div>
      </section>

      {!isLoading && rows.length === 0 && (
        <div className="department-alert department-alert--info">
          <Icon name="alertTriangle" size={16} />
          <div className="department-alert__content">
            <strong>PR Internal (Non-Production) Backend Filter Pending</strong>
            <p>
              No PR Internal records were returned from the existing <code>/api/procurement/pr</code> endpoint because
              dedicated PR Internal classification fields/endpoints are not yet persisted on the backend.
            </p>
          </div>
        </div>
      )}

      <section className="panel table-panel">
        <div className="panel__heading table-panel__heading">
          <div>
            <strong>PR Internal documents</strong>
          </div>
          <div className="button-row">
            <Button variant="excel" onClick={handleExportXLSX}>
              Export XLSX
            </Button>
            {canCreatePr && onCreate && (
              <Button onClick={onCreate}>Create PR Internal</Button>
            )}
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={filtered}
          onDetail={onDetail}
          isLoading={isLoading}
          loadingMessage="Loading PR Internal documents..."
        />
      </section>
    </>
  );
}

export default PrInternalIndex;
