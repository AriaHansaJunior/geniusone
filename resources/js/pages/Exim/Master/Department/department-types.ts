export interface DepartmentRecord {
  id: string;
  no: number;
  sectionName: string;
  unit: string;
  unitId?: string;
  warehouseId?: string;
  warehouseName?: string;
  status: boolean; // true = active, false = inactive/hidden
}

export type DepartmentSortField = "sectionName" | "unit" | "warehouseName" | "status";
export type SortDirection = "none" | "asc" | "desc";
