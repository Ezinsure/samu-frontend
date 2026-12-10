import type { ListQuery, SaleProductCategory, SaleRecord, ServiceLine } from "@/types";
import { createResourceClient } from "./resource";

export interface SaleQuery extends ListQuery {
  serviceLine?: ServiceLine;
  tcUserId?: string;
}

export type SaleListItem = SaleRecord & { tcName: string };

export interface SaleEvidenceClientInput {
  fullName?: string;
  phone?: string;
  email?: string;
  nidNumber?: string;
  accountRef?: string;
  simNumber?: string;
  variantKey?: string;
  data?: Record<string, unknown>;
  gpsLat?: number;
  gpsLng?: number;
  gpsPhotoKey?: string;
  stockUnitIds?: string[];
  manualSerial?: boolean;
}

export interface SaleInput {
  serviceLine: ServiceLine;
  productCategory: SaleProductCategory;
  productName: string;
  quantity: number;
  amountRwf: number;
  customerName: string;
  customerPhone: string;
  geo: SaleRecord["geo"];
  /** ISO date or datetime. */
  soldAt: string;
  leadId?: string;
  onboardingId?: string;
  depositRwf?: number;
  installmentMonths?: number;
  notes?: string;
  /** Required for Admin / Ops; the API forces the TC's own id for coordinators. */
  tcUserId?: string;
  /** Legacy: pick an existing serialized SIM unit from holder stock. */
  simStockUnitId?: string;
  /** Preferred for quantity-tracked SIMs — serial entered at sale. */
  simSerial?: string;
  routerStockUnitId?: string;
  /** Required for internet_4g / smartphone — COA metric variant key. */
  variantKey?: string;
  /** Schema-driven evidence (same shape as performance client row). */
  evidence?: SaleEvidenceClientInput;
}

const sales = createResourceClient<SaleListItem, SaleInput, SaleQuery>(
  "/sales",
  "sale",
);

export const getSales = sales.list;
export const getSaleById = sales.getById;
export const createSale = sales.create;
export const updateSale = sales.update;
