import type { IconName } from "../types";

export interface NavLeafItem {
  id: string;
  label: string;
  path: string;
  badge?: string | number;
  isPlaceholder?: boolean;
  disabled?: boolean;
}

export interface NavGroupItem {
  id: string;
  label: string;
  sectionHeader?: string;
  items: NavLeafItem[];
  isExpandablePlaceholder?: boolean;
  isDirectLeaf?: boolean;
  path?: string;
  isPlaceholder?: boolean;
  disabled?: boolean;
  badge?: string | number;
}

export interface NavSection {
  id: string;
  label: string;
  icon: IconName;
  path?: string; // If it's a direct leaf link like Dashboard
  groups?: NavGroupItem[];
  directItems?: NavLeafItem[];
  isUnpopulated?: boolean; // For Production
}

export const navigationConfig: NavSection[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: "home",
    path: "/dashboard",
  },
  {
    id: "stock-notification-master",
    label: "Stock Notification Master",
    icon: "bell",
    path: "/dashboard/stock-notification-master",
  },
  {
    id: "procurement",
    label: "Procurement",
    icon: "cart",
    groups: [
      {
        id: "purchase-master",
        label: "Purchase Master",
        items: [
          { id: "supplier", label: "Supplier", path: "/procurement/purchase-master/supplier" },
          { id: "payment-term", label: "Payment Term", path: "/procurement/purchase-master/payment-term" },
          { id: "purchase-category", label: "Purchase Category", path: "/procurement/purchase-master/purchase-category" },
          { id: "delivery-terms", label: "Delivery Terms", path: "/procurement/purchase-master/delivery-terms" },
          { id: "additional-costs", label: "Additional Costs", path: "/procurement/purchase-master/additional-costs" },
          { id: "pph", label: "PPH", path: "/procurement/purchase-master/pph" },
          { id: "pph-type", label: "PPH Type", path: "/procurement/purchase-master/pph-type" },
          { id: "rafaksi-type", label: "Rafaksi Type", path: "/procurement/purchase-master/rafaksi-type" },
          { id: "job-number", label: "Job Number", path: "/procurement/purchase-master/job-number" },
          { id: "item", label: "Master Item", path: "/procurement/purchase-master/item" },
        ],
      },
      {
        id: "transactions",
        label: "Transactions",
        items: [
          { id: "pr", label: "Purchase Requisition", path: "/procurement/transactions/purchase-requisition" },
          { id: "pr-internal", label: "PR Internal", path: "/procurement/transactions/pr-internal" },
          { id: "po", label: "Purchase Order", path: "/procurement/transactions/purchase-order" },
        ],
      },
      {
        id: "procurement-reports",
        label: "Reports",
        items: [
          { id: "report", label: "Report PR-PO", path: "/procurement/reports/report-pr-po" },
          { id: "pr-report", label: "Purchase Requisition Report", path: "/procurement/reports/purchase-requisition-report" },
          { id: "po-report", label: "Purchase Order Report", path: "/procurement/reports/purchase-order-report" },
        ],
      },
    ],
  },
  {
    id: "exim",
    label: "Exim",
    icon: "file",
    groups: [
      {
        id: "exim-master",
        label: "Exim Master",
        items: [
          { id: "unit", label: "Unit", path: "/exim/master/unit" },
          { id: "satuan", label: "Unit Reference", path: "/exim/master/satuan" },
          { id: "item", label: "Item", path: "/exim/master/item" },
          { id: "brand", label: "Brand", path: "/exim/master/brand" },
          { id: "classification", label: "Classification", path: "/exim/master/classification" },
          { id: "department", label: "Department", path: "/exim/master/department" },
          { id: "facility", label: "Facility", path: "/exim/master/facility" },
          { id: "hs", label: "HS", path: "/exim/master/hs" },
          { id: "type-rates-bm", label: "Type Rates BM", path: "/exim/master/type-rates-bm" },
          { id: "type-rates-cukai", label: "Type Rates Cukai", path: "/exim/master/type-rates-cukai" },
          { id: "custom-report", label: "Custom Report", path: "/exim/master/custom-report" },
          { id: "item-type", label: "Item Type", path: "/exim/master/item-type" },
          { id: "group-scrap-item", label: "Group Scrap Item", path: "/exim/master/group-scrap-item" },
          { id: "specification", label: "Specification", path: "/exim/master/specification" },
          { id: "category", label: "Category", path: "/exim/master/category" },
          { id: "style", label: "Style", path: "/exim/master/style" },
          { id: "colour", label: "Colour", path: "/exim/master/colour" },
          { id: "country", label: "Country", path: "/exim/master/country" },
          { id: "currency", label: "Currency", path: "/exim/master/currency" },
          { id: "account", label: "Account", path: "/exim/master/account" },
        ],
      },
    ],
    directItems: [
      { id: "receive-note", label: "Receive Note", path: "/exim/receive-note" },
      { id: "receive-note-return", label: "Receive Note Return", path: "/exim/receive-note-return" },
      { id: "document-history", label: "Document History", path: "/exim/document-history" },
    ],
  },
  {
    id: "warehouse",
    label: "Warehouse",
    icon: "box",
    groups: [
      {
        id: "warehouse-master",
        label: "Warehouse Master",
        items: [
          { id: "warehouse-master", label: "Warehouse", path: "/warehouse/master/warehouse" },
          { id: "warehouse-type", label: "Warehouse Type", path: "/warehouse/master/warehouse-type" },
          { id: "type-of-mutation", label: "Type of Mutation", path: "/warehouse/master/type-of-mutation", isPlaceholder: true },
          { id: "wh-type-of-request", label: "Type of Request", path: "/warehouse/master/type-of-request" },
          { id: "wh-destination-location", label: "Destination Location", path: "/warehouse/master/destination-location" },
        ],
      },
      {
        id: "warehouse-operasional",
        label: "Operasional",
        items: [
          { id: "wh-req-material", label: "Request Material", path: "/warehouse/request/request-material" },
          { id: "transfer-stock-return", label: "Transfer Stock Return", path: "/warehouse/incoming/transfer-stock-return" },
        ],
      },
      {
        id: "warehouse-adjustment",
        label: "Adjustment",
        items: [
          { id: "wh-adj-prod", label: "Adjustment Production", path: "/warehouse/adjustment/adjustment-production", isPlaceholder: true, badge: "Pending" },
          { id: "wh-adj-bc", label: "Adjustment Stock BC", path: "/warehouse/adjustment/adjustment-stock-bc", isPlaceholder: true, badge: "Pending" },
          { id: "wh-opname-material", label: "Opname Material", path: "/warehouse/adjustment/opname-material", isPlaceholder: true, badge: "Pending" },
          { id: "wh-adj-stock", label: "Adjustment Stock", path: "/warehouse/adjustment/adjustment-stock" },
        ],
      },
      {
        id: "warehouse-incoming",
        label: "Incoming",
        items: [
          { id: "transfer-stock-result", label: "Transfer Stock Result", path: "/warehouse/incoming/transfer-stock-result", isPlaceholder: true },
          { id: "receive-material-non-fasilitas", label: "Receive Material (Non-Fasilitas)", path: "/warehouse/incoming/receive-material-non-fasilitas", isPlaceholder: true },
          { id: "warehouse", label: "Receive Material (BPB)", path: "/warehouse/incoming/receive-material-bpb" },
          { id: "purchase-return", label: "Purchase Return", path: "/warehouse/incoming/purchase-return", isPlaceholder: true },
          { id: "sales-return", label: "Sales Return", path: "/warehouse/incoming/sales-return", isPlaceholder: true },
        ],
      },
      {
        id: "warehouse-outcoming",
        label: "Outcoming",
        isPlaceholder: true,
        disabled: true,
        badge: "Pending",
        items: [
          { id: "wh-out-do", label: "Delivery Order (Surat Jalan)", path: "/warehouse/outcoming/delivery-order", isPlaceholder: true },
          { id: "wh-out-issue", label: "Issue Material", path: "/warehouse/outcoming/issue-material", isPlaceholder: true },
          { id: "wh-out-disposal", label: "Disposal", path: "/warehouse/outcoming/disposal", isPlaceholder: true },
        ],
      },
      {
        id: "warehouse-request",
        label: "Request",
        items: [
          { id: "wh-req-weight-note", label: "Weight Note", path: "/warehouse/request/weight-note", isPlaceholder: true },
          { id: "wh-req-weight-note-fg", label: "Weight Note Multiple FG", path: "/warehouse/request/weight-note-multiple-fg", isPlaceholder: true },
          { id: "wh-req-shipping", label: "Shipping Instruction", path: "/warehouse/request/shipping-instruction", isPlaceholder: true },
        ],
      },
      {
        id: "warehouse-move-location",
        label: "Stock Transfer",
        isDirectLeaf: true,
        path: "/warehouse/stock-transfers",
        items: [],
      },
      {
        id: "warehouse-report",
        label: "Report",
        items: [
          { id: "wh-rep-receive-material", label: "Receive Material", path: "/warehouse/report/receive-material", isPlaceholder: true },
          { id: "wh-rep-stock-item", label: "Stock Item", path: "/warehouse/report/stock-item" },
          { id: "wh-rep-stock-card", label: "Stock Card", path: "/warehouse/report/stock-card" },
          { id: "wh-rep-stock-transfer", label: "Stock Transfer Report", path: "/warehouse/report/stock-transfer-report", isPlaceholder: true },
          { id: "wh-rep-delivery-order", label: "Delivery Order Report", path: "/warehouse/report/delivery-order-report", isPlaceholder: true },
          { id: "wh-rep-stock-mutation", label: "Stock Mutation Report", path: "/warehouse/report/stock-mutation-report", isPlaceholder: true },
          { id: "wh-rep-outstanding-request", label: "Outstanding Request", path: "/warehouse/report/outstanding-request", isPlaceholder: true },
        ],
      },
    ],
  },
  {
    id: "production",
    label: "Production",
    icon: "layers",
    isUnpopulated: true,
  },
];

export interface SidebarMenuItemDescriptor {
  id: string;
  label: string;
  section: string;
  group?: string;
}

export const ALL_SIDEBAR_MENU_ITEMS: SidebarMenuItemDescriptor[] = [
  // Dashboard & Overview
  { id: "dashboard", label: "Dashboard", section: "Dashboard", group: "Overview" },
  { id: "stock-notification-master", label: "Stock Notification Master", section: "Dashboard", group: "Overview" },

  // Procurement - Purchase Master
  { id: "supplier", label: "Supplier", section: "Procurement", group: "Purchase Master" },
  { id: "payment-term", label: "Payment Term", section: "Procurement", group: "Purchase Master" },
  { id: "purchase-category", label: "Purchase Category", section: "Procurement", group: "Purchase Master" },
  { id: "delivery-terms", label: "Delivery Terms", section: "Procurement", group: "Purchase Master" },
  { id: "additional-costs", label: "Additional Costs", section: "Procurement", group: "Purchase Master" },
  { id: "pph", label: "PPH", section: "Procurement", group: "Purchase Master" },
  { id: "pph-type", label: "PPH Type", section: "Procurement", group: "Purchase Master" },
  { id: "rafaksi-type", label: "Rafaksi Type", section: "Procurement", group: "Purchase Master" },
  { id: "job-number", label: "Job Number", section: "Procurement", group: "Purchase Master" },

  // Procurement - Transactions
  { id: "pr", label: "Purchase Requisition", section: "Procurement", group: "Transactions" },
  { id: "pr-internal", label: "PR Internal", section: "Procurement", group: "Transactions" },
  { id: "po", label: "Purchase Order", section: "Procurement", group: "Transactions" },

  // Procurement - Reports
  { id: "report", label: "Report PR-PO", section: "Procurement", group: "Reports" },
  { id: "pr-report", label: "Purchase Requisition Report", section: "Procurement", group: "Reports" },
  { id: "po-report", label: "Purchase Order Report", section: "Procurement", group: "Reports" },

  // Exim - Master
  { id: "unit", label: "Unit", section: "Exim", group: "Exim Master" },
  { id: "satuan", label: "Unit Reference", section: "Exim", group: "Exim Master" },
  { id: "item", label: "Item", section: "Exim", group: "Exim Master" },
  { id: "brand", label: "Brand", section: "Exim", group: "Exim Master" },
  { id: "classification", label: "Classification", section: "Exim", group: "Exim Master" },
  { id: "department", label: "Department", section: "Exim", group: "Exim Master" },
  { id: "facility", label: "Facility", section: "Exim", group: "Exim Master" },
  { id: "hs", label: "HS", section: "Exim", group: "Exim Master" },
  { id: "type-rates-bm", label: "Type Rates BM", section: "Exim", group: "Exim Master" },
  { id: "type-rates-cukai", label: "Type Rates Cukai", section: "Exim", group: "Exim Master" },
  { id: "custom-report", label: "Custom Report", section: "Exim", group: "Exim Master" },
  { id: "item-type", label: "Item Type", section: "Exim", group: "Exim Master" },
  { id: "group-scrap-item", label: "Group Scrap Item", section: "Exim", group: "Exim Master" },
  { id: "specification", label: "Specification", section: "Exim", group: "Exim Master" },
  { id: "category", label: "Category", section: "Exim", group: "Exim Master" },
  { id: "style", label: "Style", section: "Exim", group: "Exim Master" },
  { id: "colour", label: "Colour", section: "Exim", group: "Exim Master" },
  { id: "country", label: "Country", section: "Exim", group: "Exim Master" },
  { id: "currency", label: "Currency", section: "Exim", group: "Exim Master" },
  { id: "account", label: "Account", section: "Exim", group: "Exim Master" },

  // Exim - Operations
  { id: "receive-note", label: "Receive Note", section: "Exim", group: "Operations" },
  { id: "receive-note-return", label: "Receive Note Return", section: "Exim", group: "Operations" },
  { id: "document-history", label: "Document History", section: "Exim", group: "Operations" },

  // Warehouse - Master
  { id: "warehouse-master", label: "Warehouse", section: "Warehouse", group: "Warehouse Master" },
  { id: "warehouse-type", label: "Warehouse Type", section: "Warehouse", group: "Warehouse Master" },
  { id: "type-of-mutation", label: "Type of Mutation", section: "Warehouse", group: "Warehouse Master" },
  { id: "wh-type-of-request", label: "Type of Request", section: "Warehouse", group: "Warehouse Master" },
  { id: "wh-destination-location", label: "Destination Location", section: "Warehouse", group: "Warehouse Master" },

  // Warehouse - Adjustment
  { id: "wh-adj-prod", label: "Adjustment Production", section: "Warehouse", group: "Adjustment" },
  { id: "wh-adj-bc", label: "Adjustment Stock BC", section: "Warehouse", group: "Adjustment" },
  { id: "wh-opname-material", label: "Opname Material", section: "Warehouse", group: "Adjustment" },
  { id: "wh-adj-stock", label: "Adjustment Stock", section: "Warehouse", group: "Adjustment" },

  // Warehouse - Operasional
  { id: "wh-req-material", label: "Request Material", section: "Warehouse", group: "Operasional" },
  { id: "transfer-stock-return", label: "Transfer Stock Return", section: "Warehouse", group: "Operasional" },

  // Warehouse - Incoming
  { id: "transfer-stock-result", label: "Transfer Stock Result", section: "Warehouse", group: "Incoming" },
  { id: "receive-material-non-fasilitas", label: "Receive Material (Non-Fasilitas)", section: "Warehouse", group: "Incoming" },
  { id: "warehouse", label: "Receive Material (BPB)", section: "Warehouse", group: "Incoming" },
  { id: "purchase-return", label: "Purchase Return", section: "Warehouse", group: "Incoming" },
  { id: "sales-return", label: "Sales Return", section: "Warehouse", group: "Incoming" },

  // Warehouse - Outcoming
  { id: "wh-out-do", label: "Delivery Order (Surat Jalan)", section: "Warehouse", group: "Outcoming" },
  { id: "wh-out-issue", label: "Issue Material", section: "Warehouse", group: "Outcoming" },
  { id: "wh-out-disposal", label: "Disposal", section: "Warehouse", group: "Outcoming" },

  // Warehouse - Request
  { id: "wh-req-weight-note", label: "Weight Note", section: "Warehouse", group: "Request" },
  { id: "wh-req-weight-note-fg", label: "Weight Note Multiple FG", section: "Warehouse", group: "Request" },
  { id: "wh-req-shipping", label: "Shipping Instruction", section: "Warehouse", group: "Request" },

  // Warehouse - Stock Transfer
  { id: "warehouse-move-location", label: "Stock Transfer", section: "Warehouse", group: "Stock Transfer" },

  // Warehouse - Report
  { id: "wh-rep-receive-material", label: "Receive Material", section: "Warehouse", group: "Report" },
  { id: "wh-rep-stock-item", label: "Stock Item", section: "Warehouse", group: "Report" },
  { id: "wh-rep-stock-card", label: "Stock Card", section: "Warehouse", group: "Report" },
  { id: "wh-rep-stock-transfer", label: "Stock Transfer Report", section: "Warehouse", group: "Report" },
  { id: "wh-rep-delivery-order", label: "Delivery Order Report", section: "Warehouse", group: "Report" },
  { id: "wh-rep-stock-mutation", label: "Stock Mutation Report", section: "Warehouse", group: "Report" },
  { id: "wh-rep-outstanding-request", label: "Outstanding Request", section: "Warehouse", group: "Report" },

  // Production
  { id: "production", label: "Production Module", section: "Production", group: "General" },
];
