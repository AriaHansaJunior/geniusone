/**
 * Master Data & Module API Service — GENIUSONE UI 2.0
 * 100% Database-Backed via Laravel API Endpoints (Zero Hardcoded Fallbacks)
 */

import { apiGet, apiPost, apiPut, apiPatch, apiDelete, clearApiCache } from "./api";
import type { SupplierRecord, SupplierFormData } from "../pages/Procurement/PurchaseMaster/Supplier/supplier-types";
import type { PaymentTermRecord } from "../pages/Procurement/PurchaseMaster/PaymentTerm/payment-term-types";
import type { PurchaseCategoryRecord } from "../pages/Procurement/PurchaseMaster/PurchaseCategory/purchase-category-types";
import type { DeliveryTermRecord } from "../pages/Procurement/PurchaseMaster/DeliveryTerms/delivery-terms-types";
import type { AdditionalCostRecord } from "../pages/Procurement/PurchaseMaster/AdditionalCosts/additional-costs-types";
import type { PphRecord } from "../pages/Procurement/PurchaseMaster/Pph/pph-types";
import type { UnitRecord } from "../pages/Exim/Master/Unit/unit-types";
import type { BrandRecord } from "../pages/Exim/Master/Brand/brand-types";
import type {
  ClassificationRecord,
  ReportingTypeOption,
} from "../pages/Exim/Master/Classification/classification-types";
import type { DepartmentRecord } from "../pages/Exim/Master/Department/department-types";
import type { FacilityRecord } from "../pages/Exim/Master/Facility/facility-types";
import type { HsRecord } from "../pages/Exim/Master/Hs/hs-types";
import type { CategoryRecord } from "../pages/Exim/Master/Category/category-types";
import type { StyleRecord } from "../pages/Exim/Master/Style/style-types";
import type { ColorRecord } from "../pages/Exim/Master/Color/color-types";
import type { ItemRecord } from "../pages/Exim/Master/Item/item-types";
import type { WarehouseMasterRecord, WarehouseCoordinateRecord, WarehouseType, WarehouseTypeOption } from "../pages/Warehouse/MasterWarehouse/warehouse-master-types";
import type { CountryRecord } from "../pages/Exim/Master/Country/country-types";
import type { RafaksiTypeRecord } from "../pages/Procurement/PurchaseMaster/RafaksiType/rafaksi-type-types";
import type { CurrencyRecord } from "../pages/Exim/Master/Currency/currency-types";
import type { AccountRecord } from "../pages/Exim/Master/Account/account-types";
import type { JobNumberRecord } from "../pages/Procurement/PurchaseMaster/JobNumber/job-number-types";
import type { TypeOfRequestRecord } from "../pages/Warehouse/Master/TypeOfRequest/type-of-request-types";
import type { DestinationLocationRecord } from "../pages/Warehouse/Master/DestinationLocation/destination-location-types";
import type { ReferenceMasterRecord } from "../pages/Common/ReferenceMaster/reference-master-types";

// =========================================================================
// HELPERS
// =========================================================================

export function formatDisplayDate(val?: string | null): string {
  if (!val) return "-";
  const str = String(val).trim();
  if (!str) return "-";
  return str.replace("T", " ").slice(0, 19);
}

function isTruthyStatus(val: any): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val === 1;
  if (typeof val === "string") {
    const lower = val.trim().toLowerCase();
    return lower === "1" || lower === "true" || lower === "active" || lower === "yes";
  }
  return Boolean(val);
}

function toNumericOrCleanId(id: string | number): string {
  const raw = String(id).trim();
  const match = raw.match(/(\d+)$/);
  return match ? match[1] : raw;
}

// =========================================================================
// 0. SYSTEM CONTEXT, SETTINGS & DYNAMIC LOOKUPS
// =========================================================================

export interface SystemContextData {
  company: {
    name: string;
    legal_name: string;
    short_code: string;
    address: string;
    tax_id: string;
    customs_office: string;
    skep_kb_number: string;
    default_currency: string;
    default_ppn_rate: number;
  };
  settings: Record<string, any>;
  navigation_counts: Record<string, number>;
  current_user: any;
}

export async function fetchSystemContextApi(): Promise<SystemContextData | null> {
  const res = await apiGet<{ data: SystemContextData }>("/api/system/context");
  return res?.data ?? null;
}

export async function fetchSystemSettingsApi(): Promise<Record<string, any> | null> {
  const res = await apiGet<{ data: Record<string, any> }>("/api/system/settings");
  return res?.data ?? null;
}

export async function updateSystemSettingsApi(settings: Record<string, any>): Promise<Record<string, any> | null> {
  const res = await apiPut<{ data: Record<string, any> }>("/api/system/settings", { settings });
  return res?.data ?? null;
}

export async function fetchMasterLookupsApi(category?: string): Promise<Record<string, any> | null> {
  const res = await apiGet<{ data: Record<string, any> }>("/api/master/lookups", category ? { category } : undefined);
  return res?.data ?? null;
}

export async function fetchItemLookupsApi(): Promise<Record<string, any> | null> {
  const res = await apiGet<{ data: Record<string, any> }>("/api/exim/master/item-lookups");
  return res?.data ?? null;
}

// =========================================================================
// 1. PROCUREMENT MASTER API
// =========================================================================

function mapSupplierRecord(r: any, idx = 0): SupplierRecord {
  return {
    id: String(r.id),
    no: idx + 1,
    supplierCode: r.code || "",
    supplierName: r.name || "",
    address: r.address || "-",
    contactPerson: r.contact_person || "",
    city: r.city || "",
    state: r.state || "",
    country: r.country_name || r.country?.name || "-",
    zipcode: r.zipcode || "",
    email: r.email || "",
    telephoneNumber: r.telephone_number || "",
    paymentTerm: r.payment_term?.name || r.paymentTerm?.name || "",
    paymentMethod: r.payment_method?.name || r.paymentMethod?.name || "",
    typeRafaksi: r.rafaksi_type?.name || r.rafaksiType?.name || "-",
    currency: r.currency?.code || r.currency?.name || "",
    port: r.port?.name || "",
    npwp: r.npwp || "-",
    nitku: r.nitku || "-",
    whatsapp: r.whatsapp || "",
    wechatId: r.wechat_id || "",
    countries_id: r.countries_id ? Number(r.countries_id) : undefined,
    payment_terms_id: r.payment_terms_id ? Number(r.payment_terms_id) : undefined,
    payment_methods_id: r.payment_methods_id ? Number(r.payment_methods_id) : undefined,
    rafaksi_types_id: r.rafaksi_types_id ? Number(r.rafaksi_types_id) : undefined,
    currencies_id: r.currencies_id ? Number(r.currencies_id) : undefined,
    ports_id: r.ports_id ? Number(r.ports_id) : undefined,
    createdBy: r.created_by_name || r.created_by_user?.name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.created_at),
    hidden: !isTruthyStatus(r.status),
  };
}

export async function fetchMasterSuppliers(): Promise<SupplierRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/suppliers", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => mapSupplierRecord(r, idx));
}

export async function fetchSupplierDetailApi(id: string): Promise<SupplierRecord | null> {
  const res = await apiGet<{ data: any }>(`/api/procurement/master/suppliers/${toNumericOrCleanId(id)}`);
  if (!res?.data) return null;
  return mapSupplierRecord(res.data, 0);
}

export async function saveSupplierApi(data: SupplierFormData, editId?: string): Promise<SupplierRecord> {
  const cleanOpt = (v?: string) => (v && v.trim() !== "" && v.trim() !== "-" && v.trim() !== "—" ? v.trim() : undefined);
  const emailClean = cleanOpt(data.email);
  const payload: Record<string, any> = {
    code: data.autoGenerateCode ? undefined : cleanOpt(data.supplierCode),
    name: data.supplierName,
    address: cleanOpt(data.address),
    contact_person: cleanOpt(data.contactPerson),
    city: cleanOpt(data.city),
    state: cleanOpt(data.state),
    countries_id: data.countries_id || undefined,
    country: data.countries_id ? undefined : cleanOpt(data.country),
    zipcode: cleanOpt(data.zipcode),
    email: emailClean && emailClean.includes("@") ? emailClean : undefined,
    telephone_number: cleanOpt(data.telephoneNumber),
    payment_terms_id: data.payment_terms_id || undefined,
    payment_term: data.payment_terms_id ? undefined : cleanOpt(data.paymentTerm),
    payment_methods_id: data.payment_methods_id || undefined,
    payment_method: data.payment_methods_id ? undefined : cleanOpt(data.paymentMethod),
    rafaksi_types_id: data.rafaksi_types_id || undefined,
    rafaksi_type: data.rafaksi_types_id ? undefined : cleanOpt(data.typeRafaksi),
    currencies_id: data.currencies_id || undefined,
    currency: data.currencies_id ? undefined : cleanOpt(data.currency),
    ports_id: data.ports_id || undefined,
    port: data.ports_id ? undefined : cleanOpt(data.port),
    npwp: cleanOpt(data.npwp),
    nitku: cleanOpt(data.nitku),
    whatsapp: cleanOpt(data.whatsapp),
    wechat_id: cleanOpt(data.wechatId),
    status: 1,
  };
  const res = editId
    ? await apiPut<{ data: any }>(`/api/procurement/master/suppliers/${toNumericOrCleanId(editId)}`, payload)
    : await apiPost<{ data: any }>("/api/procurement/master/suppliers", payload);
  if (!res?.data) {
    throw new Error("Supplier was not returned after saving.");
  }
  return mapSupplierRecord(res.data, 0);
}

export async function deleteSupplierApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/suppliers/${toNumericOrCleanId(id)}`);
}

export async function toggleSupplierStatusApi(id: string, _hidden?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/suppliers/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterPaymentTerms(): Promise<PaymentTermRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/payment-terms", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    name: r.name || "",
    hidden: !isTruthyStatus(r.status),
  }));
}

export async function savePaymentTermApi(name: string, editId?: string): Promise<PaymentTermRecord> {
  const res = editId
    ? await apiPut<{ data: any }>(`/api/procurement/master/payment-terms/${toNumericOrCleanId(editId)}`, { name })
    : await apiPost<{ data: any }>("/api/procurement/master/payment-terms", { name, status: 1 });
  if (!res?.data) {
    throw new Error("Payment term was not returned after saving.");
  }
  return {
    id: String(res.data.id),
    no: 1,
    name: res.data.name || name,
    hidden: !isTruthyStatus(res.data.status ?? 1),
  };
}

export async function deletePaymentTermApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/payment-terms/${toNumericOrCleanId(id)}`);
}

export async function togglePaymentTermStatusApi(id: string, _hidden?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/payment-terms/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterPurchaseCategories(): Promise<PurchaseCategoryRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/purchase-categories", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any) => ({
    id: String(r.id),
    categoryCode: r.code || "",
    categoryName: r.name || "",
    hidden: !isTruthyStatus(r.status),
  }));
}

export async function savePurchaseCategoryApi(code: string, name: string, editId?: string): Promise<PurchaseCategoryRecord | null> {
  const payload = { code, name, status: 1 };
  const res = editId
    ? await apiPut<{ data: any }>(`/api/procurement/master/purchase-categories/${toNumericOrCleanId(editId)}`, payload)
    : await apiPost<{ data: any }>("/api/procurement/master/purchase-categories", payload);
  if (!res?.data) return null;
  return {
    id: String(res.data.id),
    categoryCode: res.data.code || code,
    categoryName: res.data.name || name,
    hidden: !isTruthyStatus(res.data.status ?? 1),
  };
}

export async function deletePurchaseCategoryApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/purchase-categories/${toNumericOrCleanId(id)}`);
}

export async function togglePurchaseCategoryStatusApi(id: string, _hidden?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/purchase-categories/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterDeliveryTerms(): Promise<DeliveryTermRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/delivery-terms", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any) => ({
    id: String(r.id),
    name: r.name || "",
    hidden: !isTruthyStatus(r.status),
  }));
}

export async function saveDeliveryTermApi(name: string, editId?: string): Promise<DeliveryTermRecord> {
  const res = editId
    ? await apiPut<{ data: any }>(`/api/procurement/master/delivery-terms/${toNumericOrCleanId(editId)}`, { name })
    : await apiPost<{ data: any }>("/api/procurement/master/delivery-terms", { name, status: 1 });
  if (!res?.data) {
    throw new Error("Delivery term was not returned after saving.");
  }
  return {
    id: String(res.data.id),
    name: res.data.name || name,
    hidden: !isTruthyStatus(res.data.status ?? 1),
  };
}

export async function deleteDeliveryTermApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/delivery-terms/${toNumericOrCleanId(id)}`);
}

export async function toggleDeliveryTermStatusApi(id: string, _hidden?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/delivery-terms/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterAdditionalCosts(): Promise<AdditionalCostRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/additional-costs", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any) => ({
    id: String(r.id),
    costCode: r.code || "",
    costName: r.name || "",
    hidden: !isTruthyStatus(r.status),
  }));
}

export async function saveAdditionalCostApi(code: string, name: string, editId?: string): Promise<AdditionalCostRecord> {
  const payload = { code, name, status: 1 };
  const res = editId
    ? await apiPut<{ data: any }>(`/api/procurement/master/additional-costs/${toNumericOrCleanId(editId)}`, payload)
    : await apiPost<{ data: any }>("/api/procurement/master/additional-costs", payload);
  if (!res?.data) {
    throw new Error("Additional cost was not returned after saving.");
  }
  return {
    id: String(res.data.id),
    costCode: res.data.code || code,
    costName: res.data.name || name,
    hidden: !isTruthyStatus(res.data.status ?? 1),
  };
}

export async function deleteAdditionalCostApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/additional-costs/${toNumericOrCleanId(id)}`);
}

export async function toggleAdditionalCostStatusApi(id: string, _hidden?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/additional-costs/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchPphTypesApi(): Promise<Array<{ id: number; name: string }>> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/pph-types");
  return (res?.data || []).map((t: any) => ({ id: Number(t.id), name: t.name || t.nama || "" }));
}

export async function fetchMasterPph(): Promise<PphRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/pph", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any) => ({
    id: String(r.id),
    name: r.name || "",
    rate: Number(r.value ?? r.rates ?? r.rate ?? 0),
    deduction: r.deduction === "yes" || r.deduction === true || r.deduction === 1 ? "Yes" : "No",
    type: r.type?.nama || r.type?.name || r.type_pph?.name || r.type_pph_name || undefined,
    hidden: !isTruthyStatus(r.status ?? "active"),
  }));
}

export async function savePphApi(rec: PphRecord, isEdit?: boolean): Promise<PphRecord> {
  const payload = {
    name: rec.name,
    value: Number(rec.rate) || 0,
    pph_type_id: rec.typeId ? Number(rec.typeId) : undefined,
    pph_type_name: rec.type || undefined,
    deduction: rec.deduction === "Yes" || (rec.deduction as any) === true ? "yes" : "no",
    status: rec.hidden ? "inactive" : "active",
  };
  const res = isEdit && rec.id
    ? await apiPut<{ data: any }>(`/api/procurement/master/pph/${toNumericOrCleanId(rec.id)}`, payload)
    : await apiPost<{ data: any }>("/api/procurement/master/pph", payload);
  if (!res?.data) {
    throw new Error("PPh tax rate was not returned after saving.");
  }
  const r = res.data;
  return {
    id: String(r.id),
    name: r.name || rec.name,
    rate: Number(r.value ?? r.rates ?? rec.rate ?? 0),
    deduction: r.deduction === "yes" || r.deduction === true || r.deduction === 1 ? "Yes" : "No",
    type: r.type?.nama || r.type?.name || r.type_pph?.name || r.type_pph_name || rec.type,
    typeId: r.pph_type_id ?? rec.typeId,
    hidden: !isTruthyStatus(r.status ?? "active"),
  };
}

export async function deletePphApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/pph/${toNumericOrCleanId(id)}`);
}

export async function togglePphStatusApi(id: string, _hidden?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/pph/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

// =========================================================================
// 2. EXIM MASTER API
// =========================================================================

export async function fetchMasterUnits(): Promise<UnitRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/units", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    name: r.unit?.nama || r.nama || r.name || r.code || "",
    status: isTruthyStatus(r.status ?? 1),
    createdBy: r.created_by_name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.created_at),
  }));
}

export async function saveUnitApi(record: UnitRecord, isEdit: boolean): Promise<UnitRecord> {
  const payload = {
    name: record.name,
    status: record.status === false ? 0 : 1,
  };
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/units/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/units", payload);
  const r = res?.data;
  if (!r) {
    throw new Error("Unit was not returned after saving.");
  }

  return {
    ...record,
    id: String(r.id),
    name: r.unit?.nama || r.nama || r.name || record.name,
    status: isTruthyStatus(r.status ?? record.status ?? 1),
    createdBy: r?.created_by_name || record.createdBy || "-",
    createdAt: formatDisplayDate(r?.created_at || record.createdAt),
  };
}

export async function deleteUnitApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/units/${toNumericOrCleanId(id)}`);
}

export async function toggleUnitStatusApi(id: string, _nextStatus?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/units/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterBrands(): Promise<BrandRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/brands", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    code: r.code || "",
    name: r.name || "",
    description: r.description || "",
    status: isTruthyStatus(r.status),
  }));
}

export async function saveBrandApi(record: BrandRecord, isEdit: boolean): Promise<BrandRecord> {
  const payload = {
    code: record.code,
    name: record.name,
    description: record.description,
    status: record.status ? 1 : 0,
  };
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/brands/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/brands", payload);
  const r = res?.data;
  if (!r) {
    throw new Error("Brand was not returned after saving.");
  }

  return {
    ...record,
    id: String(r.id),
    name: r.name || record.name,
    description: r.description ?? record.description ?? "",
    status: isTruthyStatus(r.status ?? record.status),
  };
}

export async function deleteBrandApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/brands/${toNumericOrCleanId(id)}`);
}

export async function toggleBrandStatusApi(id: string, _nextStatus?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/brands/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterClassifications(): Promise<ClassificationRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/classifications", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    code: r.code || "",
    name: r.name || "",
    description: r.description || "",
    reportingTypeId: r.reporting_types_id == null ? "" : String(r.reporting_types_id),
    reportingType:
      r.reporting_type?.name ||
      (typeof r.reporting_type === "string" ? r.reporting_type : "") ||
      r.hs_group ||
      "-",
    accountId: r.accounts_id == null ? "" : String(r.accounts_id),
    account: r.account
      ? typeof r.account === "object"
        ? `${r.account.code || ""} - ${r.account.name || ""}`.replace(/^ - | - $/g, "")
        : String(r.account)
      : r.account_name || undefined,
    status: isTruthyStatus(r.status),
  }));
}

export async function fetchMasterReportingTypes(): Promise<ReportingTypeOption[] | null> {
  const res = await apiGet<{ data: ReportingTypeOption[] }>("/api/exim/master/reporting-types", {
    per_page: 500,
  });
  if (!Array.isArray(res?.data)) {
    throw new Error("Reporting Types could not be loaded.");
  }
  return res.data.map((record) => ({
    id: String(record.id),
    name: record.name || "",
  }));
}

export async function saveClassificationApi(record: ClassificationRecord, isEdit: boolean): Promise<ClassificationRecord> {
  const payload = {
    code: record.code,
    name: record.name,
    description: record.description,
    ...(record.reportingTypeId ? { reporting_types_id: Number(record.reportingTypeId) } : {}),
    ...(record.accountId ? { accounts_id: Number(record.accountId) } : {}),
    status: record.status ? 1 : 0,
  };
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/classifications/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/classifications", payload);
  const r = res?.data;
  if (!r) {
    throw new Error("Classification was not returned after saving.");
  }

  const accountLabel = r.account
    ? `${r.account.code || ""} - ${r.account.name || ""}`.replace(/^ - | - $/g, "")
    : record.account;

  return {
    ...record,
    id: String(r.id),
    code: r.code || record.code,
    name: r.name || record.name,
    description: r.description ?? record.description ?? "",
    reportingTypeId:
      r.reporting_types_id == null ? record.reportingTypeId : String(r.reporting_types_id),
    reportingType:
      r.reporting_type?.name ||
      (typeof r.reporting_type === "string" ? r.reporting_type : "") ||
      record.reportingType ||
      "-",
    accountId: r.accounts_id == null ? record.accountId : String(r.accounts_id),
    account: accountLabel,
    status: isTruthyStatus(r.status ?? record.status),
  };
}

export async function deleteClassificationApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/classifications/${toNumericOrCleanId(id)}`);
}

export async function toggleClassificationStatusApi(id: string, _nextStatus?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/classifications/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterDepartments(): Promise<DepartmentRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/departments", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    sectionName: r.name || r.section_name || "",
    unit: r.unit?.nama || r.unit?.name || "",
    unitId: r.units_id == null ? "" : String(r.units_id),
    warehouseId: r.warehouses_id == null ? "" : String(r.warehouses_id),
    warehouseName: r.warehouse?.name || r.warehouse_name || "",
    status: isTruthyStatus(r.status),
  }));
}

export async function saveDepartmentApi(record: DepartmentRecord, isEdit: boolean): Promise<DepartmentRecord> {
  const payload = {
    units_id: record.unitId || null,
    warehouses_id: record.warehouseId ? Number(record.warehouseId) : null,
    name: record.sectionName,
    status: record.status ? 1 : 0,
  };
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/departments/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/departments", payload);
  const r = res?.data;
  if (!r) {
    throw new Error("Department was not returned after saving.");
  }

  return {
    ...record,
    id: String(r.id),
    sectionName: r.name || record.sectionName,
    unit: r.unit?.nama || r.unit?.name || record.unit,
    unitId: r.units_id == null ? record.unitId || "" : String(r.units_id),
    warehouseId: r.warehouses_id == null ? record.warehouseId || "" : String(r.warehouses_id),
    warehouseName: r.warehouse?.name || r.warehouse_name || record.warehouseName || "",
    status: isTruthyStatus(r.status ?? record.status),
  };
}

export async function deleteDepartmentApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/departments/${toNumericOrCleanId(id)}`);
}

export async function toggleDepartmentStatusApi(id: string, _nextStatus?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/departments/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterSectionsApi(departmentId?: string | number): Promise<any[]> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/sections", departmentId ? { departments_id: departmentId } : undefined);
  return res?.data ?? [];
}

export async function saveSectionApi(payload: { id?: string | number; departments_id: number; code?: string; name: string; status?: number }): Promise<any> {
  if (payload.id) {
    const res = await apiPut<{ data: any }>(`/api/exim/master/sections/${toNumericOrCleanId(payload.id)}`, payload);
    return res?.data ?? null;
  }
  const res = await apiPost<{ data: any }>("/api/exim/master/sections", payload);
  return res?.data ?? null;
}

export async function deleteSectionApi(id: string | number): Promise<boolean> {
  return apiDelete(`/api/exim/master/sections/${toNumericOrCleanId(id)}`);
}

export async function toggleSectionStatusApi(id: string | number): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/sections/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterFacilities(): Promise<FacilityRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/facilities", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    name: r.name || "",
    description: r.description || "",
    status: isTruthyStatus(r.status),
  }));
}

export async function saveFacilityApi(record: FacilityRecord, isEdit: boolean): Promise<FacilityRecord> {
  const payload = {
    name: record.name,
    description: record.description,
    status: record.status ? 1 : 0,
  };
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/facilities/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/facilities", payload);
  const r = res?.data;
  if (!r) {
    throw new Error("Facility was not returned after saving.");
  }

  return {
    ...record,
    id: String(r.id),
    name: r.name || record.name,
    description: r.description ?? record.description ?? "",
    status: isTruthyStatus(r.status ?? record.status),
  };
}

export async function deleteFacilityApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/facilities/${toNumericOrCleanId(id)}`);
}

export async function toggleFacilityStatusApi(id: string, _nextStatus?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/facilities/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchHsRateTypesApi(): Promise<{ bmTypes: Array<{ id: number; name: string }>; cukaiTypes: Array<{ id: number; name: string }> }> {
  const res = await apiGet<{ data: { bm?: any[]; cukai?: any[]; types_rates_bm?: any[]; types_rates_cukai?: any[] } }>("/api/exim/master/hs-codes/rate-types");
  const rawBm = res?.data?.bm ?? res?.data?.types_rates_bm ?? [];
  const rawCukai = res?.data?.cukai ?? res?.data?.types_rates_cukai ?? [];
  return {
    bmTypes: rawBm.map((t: any) => ({ id: Number(t.id), name: t.name || t.nama || "" })),
    cukaiTypes: rawCukai.map((t: any) => ({ id: Number(t.id), name: t.name || t.nama || "" })),
  };
}

export async function fetchMasterHsCodes(): Promise<HsRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/hs-codes", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    name: r.name || r.code || "",
    description: r.description || "",
    typeRateBmId: r.types_rates_bm_id ? Number(r.types_rates_bm_id) : r.type_rate_bm?.id ? Number(r.type_rate_bm.id) : undefined,
    typeRateBm: r.type_rate_bm?.name || r.typeRateBm?.name || r.bm_type?.name || r.bm_type_name || "-",
    ratesBm: Number(r.rates_bm ?? r.bm ?? 0),
    typeRateCukaiId: r.types_rates_cukai_id ? Number(r.types_rates_cukai_id) : r.type_rate_cukai?.id ? Number(r.type_rate_cukai.id) : undefined,
    typeRateCukai: r.type_rate_cukai?.name || r.typeRateCukai?.name || r.cukai_type?.name || r.cukai_type_name || "-",
    ratesCukai: Number(r.rates_cukai ?? r.cukai ?? 0),
    ratesPpn: Number(r.rates_ppn ?? r.ppn ?? 0),
    ratesPph: Number(r.rates_pph ?? r.pph ?? 0),
    ratesPpnbm: Number(r.rates_ppnbm ?? r.ppnbm ?? 0),
    status: isTruthyStatus(r.status ?? 1),
  }));
}

export async function saveHsApi(record: HsRecord, isEdit: boolean): Promise<HsRecord> {
  const payload: Record<string, any> = {
    name: record.name,
    description: record.description?.trim() ? record.description.trim() : null,
    rates_bm: Number(record.ratesBm) || 0,
    rates_cukai: Number(record.ratesCukai) || 0,
  };
  if (record.typeRateBmId) {
    payload.types_rates_bm_id = Number(record.typeRateBmId);
  }
  if (record.typeRateCukaiId) {
    payload.types_rates_cukai_id = Number(record.typeRateCukaiId);
  }
  if (record.status !== undefined) {
    payload.status = record.status ? 1 : 0;
  }
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/hs-codes/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/hs-codes", payload);
  const r = res?.data;
  if (!r) {
    throw new Error("HS Code was not returned after saving.");
  }
  clearApiCache();
  return {
    ...record,
    id: String(r.id),
    name: r.name || record.name,
    description: r.description ?? record.description ?? "",
    typeRateBmId: r.types_rates_bm_id ? Number(r.types_rates_bm_id) : r.type_rate_bm?.id ? Number(r.type_rate_bm.id) : record.typeRateBmId,
    typeRateBm: r.type_rate_bm?.name || r.typeRateBm?.name || r.bm_type?.name || record.typeRateBm,
    ratesBm: Number(r.rates_bm ?? record.ratesBm),
    typeRateCukaiId: r.types_rates_cukai_id ? Number(r.types_rates_cukai_id) : r.type_rate_cukai?.id ? Number(r.type_rate_cukai.id) : record.typeRateCukaiId,
    typeRateCukai: r.type_rate_cukai?.name || r.typeRateCukai?.name || r.cukai_type?.name || record.typeRateCukai,
    ratesCukai: Number(r.rates_cukai ?? record.ratesCukai),
    ratesPpn: Number(r.rates_ppn ?? record.ratesPpn ?? 0),
    ratesPph: Number(r.rates_pph ?? record.ratesPph ?? 0),
    ratesPpnbm: Number(r.rates_ppnbm ?? record.ratesPpnbm ?? 0),
    status: isTruthyStatus(r.status ?? record.status ?? 1),
  };
}

export async function toggleHsStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch<{ data?: any }>(`/api/exim/master/hs-codes/${toNumericOrCleanId(id)}/toggle-status`);
  clearApiCache();
  return Boolean(res?.data || res);
}

export async function deleteHsApi(id: string): Promise<boolean> {
  const ok = await apiDelete(`/api/exim/master/hs-codes/${toNumericOrCleanId(id)}`);
  if (ok) clearApiCache();
  return ok;
}

export async function fetchMasterCategories(): Promise<CategoryRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/categories", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    code: r.code || "",
    name: r.name || "",
    description: r.description || "",
    status: isTruthyStatus(r.status),
  }));
}

export async function saveCategoryApi(record: CategoryRecord, isEdit: boolean): Promise<CategoryRecord> {
  const payload = {
    code: record.code,
    name: record.name,
    description: record.description,
    status: record.status ? 1 : 0,
  };
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/categories/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/categories", payload);
  const r = res?.data;
  if (!r) {
    throw new Error("Category was not returned after saving.");
  }

  return {
    ...record,
    id: String(r.id),
    code: r.code || record.code,
    name: r.name || record.name,
    description: r.description ?? record.description ?? "",
    status: isTruthyStatus(r.status ?? record.status),
  };
}

export async function deleteCategoryApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/categories/${toNumericOrCleanId(id)}`);
}

export async function toggleCategoryStatusApi(id: string, _nextStatus?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/categories/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterStyles(): Promise<StyleRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/styles", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    code: r.code || "",
    name: r.name || "",
    description: r.description || "",
    status: isTruthyStatus(r.status),
  }));
}

export async function saveStyleApi(record: StyleRecord, isEdit: boolean): Promise<StyleRecord> {
  const payload = {
    code: record.code,
    name: record.name,
    description: record.description,
    status: record.status ? "active" : "inactive",
  };
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/styles/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/styles", payload);
  const r = res?.data;
  if (!r) {
    throw new Error("Style was not returned after saving.");
  }

  return {
    ...record,
    id: String(r.id),
    code: r.code || record.code,
    name: r.name || record.name,
    description: r.description ?? record.description ?? "",
    status: isTruthyStatus(r.status ?? record.status),
  };
}

export async function deleteStyleApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/styles/${toNumericOrCleanId(id)}`);
}

export async function toggleStyleStatusApi(id: string, _nextStatus?: boolean): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/styles/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterColours(): Promise<ColorRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/colours", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    code: r.code || "",
    name: r.name || "",
    grade: r.grade || "",
    status: isTruthyStatus(r.status ?? 1),
  }));
}

export async function saveColorApi(record: ColorRecord, isEdit?: boolean): Promise<ColorRecord> {
  const payload = {
    code: record.code?.trim() ? record.code.trim() : null,
    name: record.name,
    grade: record.grade ?? "",
    status: record.status === false ? 0 : 1,
  };
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/colours/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/colours", payload);
  const r = res?.data;
  if (!r) {
    throw new Error("Colour was not returned after saving.");
  }

  return {
    ...record,
    id: String(r.id),
    code: r.code || "",
    name: r.name || record.name,
    grade: r.grade ?? record.grade ?? "",
    status: isTruthyStatus(r.status ?? record.status ?? 1),
  };
}

export async function deleteColorApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/colours/${toNumericOrCleanId(id)}`);
}

export async function toggleColorStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/colours/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

function resolveUnitDisplay(
  unitObj: any,
  fallbackCode = "",
  fallbackName = ""
): { code: string; name: string } {
  const code = String(
    unitObj?.code || unitObj?.name || unitObj?.nama || fallbackCode || ""
  ).trim();
  const description = String(unitObj?.description || "").trim();
  const rawName = String(
    unitObj?.name || unitObj?.nama || fallbackName || ""
  ).trim();

  let name = rawName || code;
  if (description && description.toLowerCase() !== code.toLowerCase()) {
    name = description;
  } else if (rawName && rawName.toLowerCase() !== code.toLowerCase()) {
    name = rawName;
  }

  return { code, name };
}

function mapApiItemToRecord(r: any, idx = 0): ItemRecord {
  const uom =
    r.unit_of_measurement ||
    r.unitOfMeasurement ||
    r.unit ||
    (r.unit_name ? { name: r.unit_name } : null);
  const smallestObj = r.smallest_unit || r.smallestUnit;
  const greatestObj =
    r.greatest_unit ||
    r.greatestUnit ||
    (r.greatest_unit_name ? { name: r.greatest_unit_name } : null);

  const smallestDisp = resolveUnitDisplay(smallestObj || uom);
  const smallestId = r.smallest_unit_id
    ? Number(r.smallest_unit_id)
    : r.units_of_measurements_id
      ? Number(r.units_of_measurements_id)
      : undefined;
  const greatestId = r.greatest_unit_id ? Number(r.greatest_unit_id) : undefined;
  const unitConversion =
    r.unit_conversion !== undefined && r.unit_conversion !== null
      ? Number(r.unit_conversion)
      : 1;

  const greatestDisp = greatestObj
    ? resolveUnitDisplay(greatestObj)
    : smallestDisp;

  const facVal = r.facility?.name || r.facility_name || "";
  const hs = r.hs_code || r.hsCode;

  return {
    id: String(r.id),
    no: idx + 1,
    itemCode: r.code || "",
    kodeEksternal: r.external_code || "-",
    itemName: r.name || "",
    classification: r.classification?.name || r.classification_name || "-",
    category: r.category?.name || r.category_name || "-",
    hsCode: hs?.code || hs?.name || r.hs_code_name || "-",
    smallestUnitCode: smallestDisp.code,
    smallestUnitName: smallestDisp.name,
    greatestUnitCode: greatestDisp.code,
    greatestUnitName: greatestDisp.name,
    facility: (/non/i.test(facVal) ? "NON FASILITAS" : "FASILITAS") as "FASILITAS" | "NON FASILITAS",
    groupScrap: r.group_scrap_item?.name || r.groupScrapItem?.name || r.group_scrap || "-",
    specification: r.specification?.name || (typeof r.specification === "string" ? r.specification : "") || "-",
    origin: r.origin?.name || r.origin_name || "-",
    colour: r.colour?.name || r.colour_name || "-",
    brand: r.brand?.name || r.brand_name || "-",
    style: r.style?.name || r.style_name || "-",
    customReport: r.customs_report?.name || r.customsReport?.name || r.custom_report || "-",
    itemType: r.item_type?.name || r.itemType?.name || undefined,
    itemCategory: (() => {
      const rawCat = String(r.item_category ?? r.itemCategory ?? r.production_category ?? "").trim().toLowerCase();
      if (rawCat.includes("non")) return "Non-Produksi";
      if (rawCat.includes("prod")) return "Produksi";
      return "";
    })(),
    warehouses_id: r.warehouses_id ? Number(r.warehouses_id) : undefined,
    warehouseName: r.warehouse?.name || r.warehouse_name || "",
    unitConversion: r.unit_conversion !== undefined && r.unit_conversion !== null ? Number(r.unit_conversion) : 1,
    netto: r.netto !== undefined && r.netto !== null ? Number(r.netto) : 0,
    size: r.size || "-",
    traceByLot: Boolean(r.trace_by_lot ?? true),
    status: isTruthyStatus(r.status) ? "Active" : "Inactive",
    createdAt: formatDisplayDate(r.created_at),
    createdBy: r.created_by_user?.name || r.created_by_name || r.creator?.name || "-",
    updatedAt: formatDisplayDate(r.updated_at || r.created_at),
    updatedBy: r.updated_by_user?.name || r.updated_by_name || r.created_by_user?.name || r.created_by_name || "-",
    stock: Number(r.current_stock ?? r.stock ?? 0),
    stockUnit: smallestDisp.code,
    categories_id: r.categories_id ? Number(r.categories_id) : undefined,
    classifications_id: r.classifications_id ? Number(r.classifications_id) : undefined,
    facilities_id: r.facilities_id ? Number(r.facilities_id) : undefined,
    origins_id: r.origins_id ? Number(r.origins_id) : undefined,
    item_types_id: r.item_types_id ? Number(r.item_types_id) : undefined,
    units_of_measurements_id: r.units_of_measurements_id ? Number(r.units_of_measurements_id) : undefined,
    smallest_unit_id: r.smallest_unit_id ? Number(r.smallest_unit_id) : undefined,
    greatest_unit_id: r.greatest_unit_id ? Number(r.greatest_unit_id) : undefined,
    colours_id: r.colours_id ? Number(r.colours_id) : undefined,
    brands_id: r.brands_id ? Number(r.brands_id) : undefined,
    styles_id: r.styles_id ? Number(r.styles_id) : undefined,
    customs_reports_id: r.customs_reports_id ? Number(r.customs_reports_id) : undefined,
    group_scrap_items_id: r.group_scrap_items_id ? Number(r.group_scrap_items_id) : undefined,
    specifications_id: r.specifications_id ? Number(r.specifications_id) : undefined,
    hs_code_id: r.hs_code_id ? Number(r.hs_code_id) : undefined,
    job_number_id: r.job_number_id ? Number(r.job_number_id) : undefined,
  };
}

export async function fetchMasterItems(): Promise<ItemRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/items", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => mapApiItemToRecord(r, idx));
}

export async function saveItemApi(record: ItemRecord, isEdit: boolean): Promise<ItemRecord> {
  const cleanCode = (val?: string) => (val && val.trim() !== "" && val.trim() !== "-" ? val.trim() : undefined);
  const payload: Record<string, any> = {
    code: cleanCode(record.itemCode),
    external_code: cleanCode(record.kodeEksternal),
    name: record.itemName,
    classifications_id: record.classifications_id ? Number(record.classifications_id) : undefined,
    categories_id: record.categories_id ? Number(record.categories_id) : undefined,
    facilities_id: record.facilities_id ? Number(record.facilities_id) : undefined,
    origins_id: record.origins_id ? Number(record.origins_id) : undefined,
    item_types_id: record.item_types_id ? Number(record.item_types_id) : undefined,
    item_category: record.itemCategory || undefined,
    warehouses_id: record.warehouses_id ? Number(record.warehouses_id) : undefined,
    units_of_measurements_id: record.units_of_measurements_id ? Number(record.units_of_measurements_id) : undefined,
    smallest_unit_id: record.smallest_unit_id ? Number(record.smallest_unit_id) : undefined,
    greatest_unit_id: record.greatest_unit_id ? Number(record.greatest_unit_id) : null,
    unit_conversion: record.unitConversion !== undefined ? Number(record.unitConversion) : undefined,
    netto: record.netto !== undefined ? Number(record.netto) : undefined,
    size: cleanCode(record.size),
    colours_id: record.colours_id ? Number(record.colours_id) : undefined,
    brands_id: record.brands_id ? Number(record.brands_id) : undefined,
    styles_id: record.styles_id ? Number(record.styles_id) : undefined,
    customs_reports_id: record.customs_reports_id ? Number(record.customs_reports_id) : undefined,
    group_scrap_items_id: record.group_scrap_items_id ? Number(record.group_scrap_items_id) : undefined,
    specifications_id: record.specifications_id ? Number(record.specifications_id) : undefined,
    hs_code_id: record.hs_code_id ? Number(record.hs_code_id) : undefined,
    job_number_id: record.job_number_id ? Number(record.job_number_id) : undefined,
    trace_by_lot: record.traceByLot ? 1 : 0,
    status: record.status === "Active" ? 1 : 0,
  };
  const res = isEdit
    ? await apiPut<{ data: any }>(`/api/exim/master/items/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/items", payload);
  if (!res?.data?.id) {
    throw new Error("Item was not returned after saving.");
  }
  return mapApiItemToRecord(res.data, (record.no || 1) - 1);
}

export async function deleteItemApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/items/${toNumericOrCleanId(id)}`);
}

export async function toggleItemStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/items/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

// =========================================================================
// 3. WAREHOUSE MASTER, TYPE OF REQUEST, DESTINATION LOCATION
// =========================================================================

export async function fetchWarehouseTypesApi(): Promise<WarehouseTypeOption[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/warehouse/master/warehouse-types");
  if (!res?.data) return null;
  return res.data.map((t: any) => ({ id: String(t.id), name: t.name || t.nama || "" }));
}

export async function fetchMasterWarehouses(): Promise<WarehouseMasterRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/warehouse/master/warehouses", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => {
    const rawType = r.type?.name || r.warehouse_type?.name || r.type_name || "Raw Material";
    const coords: WarehouseCoordinateRecord[] = Array.isArray(r.coordinates)
      ? r.coordinates.map((c: any) => ({
        id: String(c.id),
        warehouseId: String(r.id),
        name: c.name || c.code || "",
        status: isTruthyStatus(c.status ?? 1),
      }))
      : [];

    return {
      id: String(r.id),
      code: r.code || "",
      no: idx + 1,
      name: r.name || "",
      type: rawType as WarehouseType,
      warehouseTypeId: r.warehouse_types_id == null ? "" : String(r.warehouse_types_id),
      description: r.description || "",
      status: isTruthyStatus(r.status),
      coordinates: coords,
    };
  });
}

export async function saveWarehouseMasterApi(record: WarehouseMasterRecord, isEdit?: boolean): Promise<WarehouseMasterRecord> {
  if (!record.warehouseTypeId) {
    throw new Error("Please choose a valid Warehouse Type.");
  }

  const payload = {
    name: record.name,
    warehouse_types_id: Number(record.warehouseTypeId),
    description: record.description,
    status: record.status ? 1 : 0,
  };
  const res = isEdit && record.id
    ? await apiPut<{ data: any }>(`/api/warehouse/master/warehouses/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/warehouse/master/warehouses", payload);
  if (!res?.data) {
    throw new Error("Warehouse was not returned after saving.");
  }
  const r = res.data;
  return {
    ...record,
    id: String(r.id),
    code: r.code || record.code || "",
    name: r.name || record.name,
    type: (r.type?.name || record.type) as WarehouseType,
    warehouseTypeId: r.warehouse_types_id == null ? record.warehouseTypeId : String(r.warehouse_types_id),
    description: r.description ?? record.description ?? "",
    status: isTruthyStatus(r.status ?? record.status),
    coordinates: record.coordinates || [],
  };
}

export async function deleteWarehouseMasterApi(id: string): Promise<boolean> {
  return apiDelete(`/api/warehouse/master/warehouses/${toNumericOrCleanId(id)}`);
}

export async function toggleWarehouseMasterStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/warehouse/master/warehouses/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function saveWarehouseCoordinateApi(coord: WarehouseCoordinateRecord): Promise<WarehouseCoordinateRecord | null> {
  const rawWh = String(coord.warehouseId || "").trim();
  const payload: Record<string, any> = {
    code: coord.name,
    name: coord.name,
    status: 1,
  };
  if (/^\d+$/.test(rawWh)) {
    payload.warehouses_id = Number(rawWh);
  }
  const res = await apiPost<{ data: any }>(`/api/warehouse/master/warehouses/${encodeURIComponent(rawWh)}/coordinates`, payload);
  if (!res?.data) return null;
  return {
    id: String(res.data.id),
    warehouseId: String(res.data.warehouses_id || coord.warehouseId),
    name: res.data.name || res.data.code || coord.name,
    status: isTruthyStatus(res.data.status ?? 1),
  };
}

export async function toggleWarehouseCoordinateStatusApi(
  coordinateId: string,
  nextStatus: boolean
): Promise<boolean> {
  const res = await apiPatch(
    `/api/warehouse/master/coordinates/${toNumericOrCleanId(coordinateId)}`,
    { status: nextStatus ? 1 : 0 }
  );
  return Boolean(res);
}

export async function deleteWarehouseCoordinateApi(coordinateId: string): Promise<boolean> {
  return apiDelete(`/api/warehouse/master/coordinates/${toNumericOrCleanId(coordinateId)}`);
}

export async function fetchWarehouseTypesOfRequestApi(): Promise<TypeOfRequestRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/warehouse/master/type-of-requests", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    name: r.name || "",
    departmentId: String(r.departmentId ?? r.departments_id ?? ""),
    department: typeof r.department === "string" ? r.department : r.department?.name || "",
    requiresJobNumber: r.requiresJobNumber !== undefined ? Boolean(r.requiresJobNumber) : Boolean(r.requires_job_number),
    description: r.description || "",
    status: isTruthyStatus(r.status) ? "Active" : "Inactive",
    createdAt: formatDisplayDate(r.created_at),
    createdBy: r.created_by || r.creator?.name || "-",
  }));
}

export async function saveWarehouseTypeOfRequestApi(record: TypeOfRequestRecord, isEdit?: boolean): Promise<TypeOfRequestRecord> {
  const payload = {
    name: record.name,
    departments_id: record.departmentId ? Number(record.departmentId) : null,
    requires_job_number: Boolean(record.requiresJobNumber),
    description: record.description,
    status: record.status === "Active" ? 1 : 0,
  };
  const res = isEdit && record.id
    ? await apiPut<{ data: any }>(`/api/warehouse/master/type-of-requests/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/warehouse/master/type-of-requests", payload);
  if (!res?.data) {
    throw new Error("The Type of Request could not be saved.");
  }
  const r = res.data;
  return {
    ...record,
    id: String(r.id),
    name: r.name || record.name,
    departmentId: String(r.departmentId ?? r.departments_id ?? record.departmentId),
    department: typeof r.department === "string" ? r.department : r.department?.name || record.department,
    requiresJobNumber: r.requiresJobNumber !== undefined
      ? Boolean(r.requiresJobNumber)
      : Boolean(r.requires_job_number ?? record.requiresJobNumber),
    status: isTruthyStatus(r.status) ? "Active" : "Inactive",
    createdAt: formatDisplayDate(r.created_at || record.createdAt),
    createdBy: r.created_by || record.createdBy || "-",
  };
}

export async function deleteWarehouseTypeOfRequestApi(id: string): Promise<boolean> {
  return apiDelete(`/api/warehouse/master/type-of-requests/${toNumericOrCleanId(id)}`);
}

export async function toggleWarehouseTypeOfRequestStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/warehouse/master/type-of-requests/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchDestinationLocationsApi(): Promise<DestinationLocationRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/warehouse/master/destination-locations", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    code: r.code || "",
    name: r.name || "",
    locationType: (["Production Area", "Warehouse", "Workshop", "Laboratory", "Office", "Shipping Area"].includes(r.location_type)
      ? r.location_type
      : "Production Area") as DestinationLocationRecord["locationType"],
    department: r.department?.name || r.department_name || "-",
    pic: r.pic || "-",
    description: r.description || "",
    status: isTruthyStatus(r.status) ? "Active" : "Inactive",
    createdAt: formatDisplayDate(r.created_at),
    createdBy: r.created_by || r.creator?.name || "-",
  }));
}

export async function saveDestinationLocationApi(record: DestinationLocationRecord, isEdit?: boolean): Promise<DestinationLocationRecord> {
  const payload = {
    name: record.name,
    description: record.description,
    status: record.status === "Active" ? 1 : 0,
  };
  const res = isEdit && record.id
    ? await apiPut<{ data: any }>(`/api/warehouse/master/destination-locations/${toNumericOrCleanId(record.id)}`, payload)
    : await apiPost<{ data: any }>("/api/warehouse/master/destination-locations", payload);
  if (!res?.data) {
    throw new Error("The Destination Location could not be saved.");
  }
  const r = res.data;
  return {
    ...record,
    id: String(r.id),
    code: r.code || record.code,
    name: r.name || record.name,
    locationType: r.locationType || r.location_type || record.locationType,
    pic: r.pic ?? record.pic,
    description: r.description ?? record.description,
    status: isTruthyStatus(r.status) ? "Active" : "Inactive",
    createdAt: formatDisplayDate(r.created_at || record.createdAt),
    createdBy: r.created_by || record.createdBy || "-",
  };
}

export async function deleteDestinationLocationApi(id: string): Promise<boolean> {
  return apiDelete(`/api/warehouse/master/destination-locations/${toNumericOrCleanId(id)}`);
}

export async function toggleDestinationLocationStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/warehouse/master/destination-locations/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

// =========================================================================
// 4. ADDITIONAL SHARED MASTERS (COUNTRY, RAFAKSI, CURRENCY, ACCOUNT, JOB NO)
// =========================================================================

export async function fetchMasterCountries(): Promise<CountryRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/countries", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    code: r.code || "",
    name: r.name || "",
    status: isTruthyStatus(r.status),
    createdBy: r.created_by_name || r.created_by_user?.name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.updated_at || r.created_at),
  }));
}

export async function saveCountryApi(data: { code?: string; name: string; status: boolean }, id?: string): Promise<CountryRecord> {
  const payload = { code: data.code?.trim() || null, name: data.name, status: data.status ? 1 : 0 };
  const res = id
    ? await apiPut<{ data: any }>(`/api/procurement/master/countries/${toNumericOrCleanId(id)}`, payload)
    : await apiPost<{ data: any }>("/api/procurement/master/countries", payload);
  if (!res?.data) {
    throw new Error("Country was not returned after saving.");
  }
  const r = res.data;
  return {
    id: String(r.id),
    no: 1,
    code: r.code || data.code || "",
    name: r.name || data.name,
    status: isTruthyStatus(r.status),
    createdBy: r.created_by_name || r.created_by_user?.name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.updated_at || r.created_at),
  };
}

export async function deleteCountryApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/countries/${toNumericOrCleanId(id)}`);
}

export async function toggleCountryStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/countries/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterRafaksiTypes(): Promise<RafaksiTypeRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/rafaksi-types", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    code: r.code || "",
    name: r.name || "",
    description: r.description || "",
    status: isTruthyStatus(r.status),
    createdBy: r.created_by_name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.updated_at || r.created_at),
  }));
}

export async function saveRafaksiTypeApi(
  data: { code?: string; name: string; description?: string; status: boolean },
  id?: string
): Promise<RafaksiTypeRecord> {
  const payload = {
    code: data.code?.trim() || null,
    name: data.name,
    description: data.description || "",
    status: data.status ? 1 : 0,
  };
  const res = id
    ? await apiPut<{ data: any }>(`/api/procurement/master/rafaksi-types/${toNumericOrCleanId(id)}`, payload)
    : await apiPost<{ data: any }>("/api/procurement/master/rafaksi-types", payload);
  if (!res?.data) {
    throw new Error("Rafaksi type was not returned after saving.");
  }
  const r = res.data;
  return {
    id: String(r.id),
    no: 1,
    code: r.code || data.code || "",
    name: r.name || data.name,
    description: r.description || data.description || "",
    status: isTruthyStatus(r.status),
    createdBy: r.created_by_name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.updated_at || r.created_at),
  };
}

export async function deleteRafaksiTypeApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/rafaksi-types/${toNumericOrCleanId(id)}`);
}

export async function toggleRafaksiTypeStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/rafaksi-types/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterCurrencies(): Promise<CurrencyRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/currencies", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    currencyCode: r.code || "",
    currencyName: r.name || "",
    symbol: r.symbol || r.code || "",
    syncStatus: (r.sync_status || (isTruthyStatus(r.status) ? "Synced" : "Not Synced")) as CurrencyRecord["syncStatus"],
    lastSynced: formatDisplayDate(r.last_synced_at || r.updated_at || r.created_at),
    status: isTruthyStatus(r.status ?? 1),
    createdBy: r.created_by_name || r.created_by_user?.name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.created_at),
  }));
}

export async function saveCurrencyApi(
  data: { currencyCode: string },
  id?: string
): Promise<CurrencyRecord> {
  const payload = { code: data.currencyCode };
  const res = id
    ? await apiPut<{ data: any }>(`/api/procurement/master/currencies/${toNumericOrCleanId(id)}`, payload)
    : await apiPost<{ data: any }>("/api/procurement/master/currencies", payload);
  if (!res?.data) {
    throw new Error("Currency was not returned after saving.");
  }
  const r = res.data;
  return {
    id: String(r.id),
    no: 1,
    currencyCode: r.code || data.currencyCode,
    currencyName: r.name || r.code || data.currencyCode,
    symbol: r.symbol || r.code || data.currencyCode,
    syncStatus: (r.sync_status || "Synced") as CurrencyRecord["syncStatus"],
    lastSynced: formatDisplayDate(r.last_synced_at || r.updated_at || r.created_at),
    status: isTruthyStatus(r.status ?? 1),
    createdBy: r.created_by_name || r.created_by_user?.name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.created_at),
  };
}

export async function deleteCurrencyApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/currencies/${toNumericOrCleanId(id)}`);
}

export async function toggleCurrencyStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/currencies/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterAccounts(): Promise<AccountRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/exim/master/accounts", { per_page: 500 });
  if (!Array.isArray(res?.data)) {
    throw new Error("Accounts could not be loaded.");
  }
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    accountCode: r.code || "",
    accountName: r.name || "",
    category: r.category || r.type || "Inventory",
    status: isTruthyStatus(r.status),
    createdBy: r.created_by_name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.updated_at || r.created_at),
  }));
}

export async function saveAccountApi(
  data: { accountCode: string; accountName: string; status: boolean },
  id?: string
): Promise<AccountRecord> {
  const payload = {
    code: data.accountCode,
    name: data.accountName,
    status: data.status ? "active" : "inactive",
  };
  const res = id
    ? await apiPut<{ data: any }>(`/api/exim/master/accounts/${toNumericOrCleanId(id)}`, payload)
    : await apiPost<{ data: any }>("/api/exim/master/accounts", payload);
  if (!res?.data) {
    throw new Error("Account was not returned after saving.");
  }
  const r = res.data;
  return {
    id: String(r.id),
    no: 1,
    accountCode: r.code || data.accountCode,
    accountName: r.name || data.accountName,
    category: r.category || "Inventory",
    status: isTruthyStatus(r.status),
    createdBy: r.created_by_name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.updated_at || r.created_at),
  };
}

export async function deleteAccountApi(id: string): Promise<boolean> {
  return apiDelete(`/api/exim/master/accounts/${toNumericOrCleanId(id)}`);
}

export async function toggleAccountStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/exim/master/accounts/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

export async function fetchMasterJobNumbers(): Promise<JobNumberRecord[] | null> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/job-numbers", { per_page: 500 });
  if (!res?.data) return null;
  return res.data.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    jobNumber: r.code || r.job_number || "",
    jobName: r.name || r.description || "",
    department: (typeof r.department === "string" ? r.department : r.department?.name) || r.department_name || "-",
    departmentId: String(r.departments_id ?? r.department?.id ?? ""),
    status: isTruthyStatus(r.status),
    createdBy: r.created_by_name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.updated_at || r.created_at),
  }));
}

export async function saveJobNumberApi(
  data: { jobNumber: string; jobName?: string; department?: string; departmentId?: string; status: boolean },
  id?: string
): Promise<JobNumberRecord | null> {
  const payload = {
    code: data.jobNumber,
    name: data.jobName || data.jobNumber,
    departments_id: data.departmentId ? Number(data.departmentId) : null,
    status: data.status ? 1 : 0,
  };
  const res = id
    ? await apiPut<{ data: any }>(`/api/procurement/master/job-numbers/${toNumericOrCleanId(id)}`, payload)
    : await apiPost<{ data: any }>("/api/procurement/master/job-numbers", payload);
  if (!res?.data) return null;
  const r = res.data;
  return {
    id: String(r.id),
    no: 1,
    jobNumber: r.code || data.jobNumber,
    jobName: r.name || r.description || data.jobName || "",
    department: (typeof r.department === "string" ? r.department : r.department?.name) || r.department_name || data.department || "-",
    departmentId: String(r.departments_id ?? r.department?.id ?? data.departmentId ?? ""),
    status: isTruthyStatus(r.status),
    createdBy: r.created_by_name || r.creator?.name || "-",
    createdAt: formatDisplayDate(r.updated_at || r.created_at),
  };
}

export async function deleteJobNumberApi(id: string): Promise<boolean> {
  return apiDelete(`/api/procurement/master/job-numbers/${toNumericOrCleanId(id)}`);
}

export async function toggleJobNumberStatusApi(id: string): Promise<boolean> {
  const res = await apiPatch(`/api/procurement/master/job-numbers/${toNumericOrCleanId(id)}/toggle-status`);
  return Boolean(res);
}

// =========================================================================
// 5. REFERENCE MASTERS READERS (EXISTING BACKEND READ ENDPOINTS)
// =========================================================================

function mapReferenceRows(rows: any[], hasStatus = true): ReferenceMasterRecord[] {
  return rows.map((r: any, idx: number) => ({
    id: String(r.id),
    no: idx + 1,
    code: r.code ?? undefined,
    name: r.name || r.nama || "",
    status: hasStatus ? isTruthyStatus(r.status ?? 1) : undefined,
  }));
}

export async function fetchPphTypesMasterApi(): Promise<ReferenceMasterRecord[]> {
  const res = await apiGet<{ data: any[] }>("/api/procurement/master/pph-types");
  return mapReferenceRows(Array.isArray(res?.data) ? res.data : [], false);
}

export async function fetchTypeRatesBmMasterApi(): Promise<ReferenceMasterRecord[]> {
  const res = await apiGet<{ data: { bm?: any[]; types_rates_bm?: any[] } }>("/api/exim/master/hs-codes/rate-types");
  const rows = res?.data?.bm ?? res?.data?.types_rates_bm ?? [];
  return mapReferenceRows(Array.isArray(rows) ? rows : [], true);
}

export async function fetchTypeRatesCukaiMasterApi(): Promise<ReferenceMasterRecord[]> {
  const res = await apiGet<{ data: { cukai?: any[]; types_rates_cukai?: any[] } }>("/api/exim/master/hs-codes/rate-types");
  const rows = res?.data?.cukai ?? res?.data?.types_rates_cukai ?? [];
  return mapReferenceRows(Array.isArray(rows) ? rows : [], true);
}

export async function fetchCustomsReportsMasterApi(): Promise<ReferenceMasterRecord[]> {
  const res = await apiGet<{ data: Record<string, any> }>("/api/master/lookups");
  const rows = res?.data?.customs_reports ?? [];
  return mapReferenceRows(Array.isArray(rows) ? rows : [], true);
}

export async function fetchItemTypesMasterApi(): Promise<ReferenceMasterRecord[]> {
  const res = await apiGet<{ data: Record<string, any> }>("/api/master/lookups");
  const rows = res?.data?.item_types ?? [];
  return mapReferenceRows(Array.isArray(rows) ? rows : [], true);
}

export async function fetchGroupScrapItemsMasterApi(): Promise<ReferenceMasterRecord[]> {
  const res = await apiGet<{ data: Record<string, any> }>("/api/master/lookups");
  const rows = res?.data?.group_scrap_items ?? [];
  return mapReferenceRows(Array.isArray(rows) ? rows : [], true);
}

export async function fetchSpecificationsMasterApi(): Promise<ReferenceMasterRecord[]> {
  const res = await apiGet<{ data: Record<string, any> }>("/api/master/lookups");
  const rows = res?.data?.specifications ?? [];
  return mapReferenceRows(Array.isArray(rows) ? rows : [], true);
}

export async function fetchWarehouseTypesListApi(): Promise<ReferenceMasterRecord[]> {
  const res = await apiGet<{ data: any[] }>("/api/warehouse/master/warehouse-types");
  return mapReferenceRows(Array.isArray(res?.data) ? res.data : [], true);
}

export async function saveReferenceMasterApi(
  key: string,
  payload: { code?: string; name: string; status?: boolean }
): Promise<ReferenceMasterRecord> {
  const res = await apiPost<{ data: any }>(`/api/master/reference/${encodeURIComponent(key)}`, payload);
  const r = res?.data;
  if (!r) {
    throw new Error("Reference record was not returned after saving.");
  }
  clearApiCache();
  return {
    id: String(r.id),
    no: 1,
    code: r.code ?? payload.code,
    name: r.name || r.nama || payload.name,
    status: r.status !== undefined ? isTruthyStatus(r.status) : payload.status,
  };
}

export async function toggleReferenceMasterStatusApi(
  key: string,
  id: string
): Promise<boolean> {
  const res = await apiPatch<{ data?: any }>(
    `/api/master/reference/${encodeURIComponent(key)}/${toNumericOrCleanId(id)}/toggle-status`
  );
  clearApiCache();
  return Boolean(res?.data || res);
}

export async function deleteReferenceMasterApi(key: string, id: string): Promise<boolean> {
  const ok = await apiDelete(`/api/master/reference/${encodeURIComponent(key)}/${toNumericOrCleanId(id)}`);
  if (ok) clearApiCache();
  return ok;
}

// Re-export Operations, Warehouse, Dashboard, Reports & Admin APIs
export * from "./operationsAndDashboardApi";
