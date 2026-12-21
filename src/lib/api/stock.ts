import { API_BASE_URL, apiRequest } from "@/lib/http/client";
import { apiRequestList } from "@/lib/http/list";
import { runMutation, type MutationResult } from "@/lib/http/mutation";
import type { FilterOption } from "@/components/shared/filter-select";
import type { ListQuery, Paginated, SessionUser } from "@/types";
import type { StatusTone } from "@/components/shared/status-badge";

export type StockUnitStatus =
  | "in_warehouse"
  | "in_transit"
  | "with_holder"
  | "sold"
  | "replaced_out"
  | "returned_by_customer"
  | "damaged"
  | "returned_to_supplier"
  | "written_off";

export type StockMovementType =
  | "intake"
  | "assign"
  | "accept"
  | "decline"
  | "sale"
  | "replacement"
  | "customer_return"
  | "return_to_office"
  | "confirm_return"
  | "adjust"
  | "return_to_supplier"
  | "write_off";

export interface StockAttributeFieldDef {
  key: string;
  label: string;
  type: "text" | "select";
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
}

export type StockTrackingMode = "serialized" | "quantity";

export interface StockItemType {
  id: string;
  key: string;
  label: string;
  description?: string;
  enabled: boolean;
  sortOrder: number;
  trackingMode?: StockTrackingMode;
  lowStockThreshold?: number;
  attributesSchema?: { fields: StockAttributeFieldDef[] };
  unitCount: number;
  updatedAt: string;
}

export function isQuantityTrackedType(
  type?: Pick<StockItemType, "trackingMode" | "key"> | null,
): boolean {
  if (!type) return false;
  // Catalog SIMs are quantity-tracked even if an older DB row still says serialized.
  if (type.key === "sim_4g") return true;
  return type.trackingMode === "quantity";
}

export interface StockHolder {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface StockIntakeBatchRef {
  id: string;
  label: string;
  receivedAt: string;
  supplierRef?: string;
}

export interface StockUnit {
  id: string;
  serial: string;
  status: StockUnitStatus;
  condition?: string;
  notes?: string;
  attributes?: Record<string, unknown>;
  type: { id: string; key: string; label: string };
  holder: StockHolder | null;
  intakeBatch?: StockIntakeBatchRef;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  type: StockMovementType;
  fromHolderId?: string;
  toHolderId?: string;
  fromHolder?: { id: string; name: string; email: string };
  toHolder?: { id: string; name: string; email: string };
  reasonCode?: string;
  note?: string;
  refType?: string;
  refId?: string;
  actor: { id: string; name: string; email: string };
  createdAt: string;
}

export interface StockUnitTransferHistoryItem {
  itemId: string;
  serial: string;
  decision: StockTransferItemDecision;
  decisionNote?: string;
  condition?: string;
  transfer: {
    id: string;
    kind: "assignment" | "return";
    status: StockTransferStatus;
    note?: string;
    reasonCode?: string;
    createdAt: string;
    updatedAt: string;
    toUser?: StockHolder;
    fromUser?: StockHolder;
    createdBy: { id: string; name: string; email: string };
    events: Array<{
      id: string;
      type: string;
      note?: string;
      revision?: number;
      actor: { id: string; name: string; email: string };
      createdAt: string;
    }>;
  };
}

export interface StockUnitDetail extends StockUnit {
  movements: StockMovement[];
  transferHistory?: StockUnitTransferHistoryItem[];
}

export interface StockQuantityBalanceRow {
  type: { id: string; key: string; label: string };
  quantity: number;
}

export interface StockOverview {
  total: number;
  byStatus: Record<string, number>;
  byType: Array<{
    type: {
      id: string;
      key: string;
      label: string;
      trackingMode?: StockTrackingMode;
    };
    total: number;
    byStatus: Record<string, number>;
    quantityBalance?: {
      warehouse: number;
      withHolder: number;
      inTransit?: number;
    };
  }>;
  /** Holder quantity pools (My stock), e.g. SIMs on hand. */
  quantityBalances?: StockQuantityBalanceRow[];
  pendingIncoming?: number;
  pendingOutgoing?: number;
  /** Admin overview: month-to-date sold (serial + commercial/legacy). */
  soldThisMonth?: {
    serial: number;
    commercial: number;
    legacyEvidence: number;
    nonSerialized: number;
    total: number;
  };
}

export type StockTransferStatus =
  | "draft"
  | "pending"
  | "accepted"
  | "partially_accepted"
  | "declined"
  | "cancelled";

export type StockTransferItemDecision =
  | "pending"
  | "accepted"
  | "missing"
  | "wrong"
  | "declined";

export interface StockAssignableHolder {
  id: string;
  name: string;
  email: string;
  role: string;
  workingDistrict?: string;
  workingProvince?: string;
}

export interface StockHolderBreakdownRow {
  holder: {
    id: string;
    name: string;
    email: string;
    role: string;
    workingDistrict?: string;
  };
  total: number;
  byStatus: Record<string, number>;
  byType?: Array<{
    typeKey: string;
    typeLabel: string;
    trackingMode: StockTrackingMode;
    withHolder: number;
    inTransit: number;
  }>;
  pendingAssignments: number;
}

export interface HolderUnitRow {
  id: string;
  serial: string;
  status: StockUnitStatus;
  type: { id: string; key: string; label: string };
  attributes: Record<string, unknown> | null;
  brand?: string;
  model?: string;
  attributeLabel?: string | null;
  heldSince: string;
  createdAt: string;
  updatedAt: string;
}

export interface HolderUnitsResult {
  holder: {
    id: string;
    name: string;
    email: string;
    role: string;
    workingDistrict?: string;
    status: string;
  };
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  data: HolderUnitRow[];
}

export interface StockTransferItem {
  id: string;
  unitId: string;
  serial: string;
  typeKey: string;
  typeLabel: string;
  condition?: string;
  decision: StockTransferItemDecision;
  decisionNote?: string;
  unit: {
    id: string;
    serial: string;
    status: StockUnitStatus;
    condition?: string;
    type: { id: string; key: string; label: string };
  };
}

export interface StockTransfer {
  id: string;
  kind: "assignment" | "return";
  status: StockTransferStatus;
  revision: number;
  confirmedRevision?: number;
  holderConfirmedRevision?: number;
  officeConfirmedRevision?: number;
  holderConfirmed?: boolean;
  officeConfirmed?: boolean;
  reasonCode?: string;
  note?: string;
  fromUser: StockHolder | null;
  toUser: StockHolder;
  createdBy: { id: string; name: string; email: string };
  /** Present on quantity-tracked assignments/returns (no serial line items). */
  type?: {
    id: string;
    key: string;
    label: string;
    trackingMode?: StockTrackingMode;
  };
  quantity?: number;
  isQuantity?: boolean;
  respondedAt?: string;
  createdAt: string;
  updatedAt: string;
  items: StockTransferItem[];
  events: Array<{
    id: string;
    type: string;
    note?: string;
    revision?: number;
    payload?: Record<string, unknown>;
    actor: { id: string; name: string; email: string };
    createdAt: string;
  }>;
  itemCount: number;
}

export type ReturnReasonCode =
  | "no_sales"
  | "faulty"
  | "end_of_contract"
  | "excess_stock"
  | "other";

export const RETURN_REASON_OPTIONS: FilterOption[] = [
  { value: "no_sales", label: "No sales" },
  { value: "faulty", label: "Faulty" },
  { value: "end_of_contract", label: "End of contract" },
  { value: "excess_stock", label: "Excess stock" },
  { value: "other", label: "Other" },
];

export function returnReasonLabel(code?: string | null): string {
  if (!code) return "—";
  return (
    RETURN_REASON_OPTIONS.find((option) => option.value === code)?.label ?? code
  );
}

export type IntakePreviewRowStatus =
  | "ready"
  | "invalid"
  | "duplicate_in_file"
  | "exists";

export interface IntakePreview {
  type: { id: string; key: string; label: string };
  total: number;
  ready: number;
  /** Units credited via quantity lines (no serial preview rows). */
  quantityReady?: number;
  invalid: number;
  duplicates: number;
  exists: number;
  rows: Array<{
    serial: string;
    typeKey?: string;
    status: IntakePreviewRowStatus;
    reason?: string;
  }>;
}

export interface IntakeResult {
  created: number;
  skipped: number;
  batchId?: string;
  batchLabel?: string;
  preview: IntakePreview;
}

export interface StockBatchCompositionRow {
  status: StockUnitStatus;
  label: string;
  count: number;
  percent: number;
}

export interface StockIntakeBatchSummary {
  id: string;
  label: string;
  supplierRef?: string;
  note?: string;
  receivedAt: string;
  createdAt: string;
  type: { id: string; key: string; label: string } | null;
  createdBy: { id: string; name: string; email: string };
  unitCount: number;
  composition: StockBatchCompositionRow[];
  byType: Array<{
    type: { id: string; key: string; label: string };
    total: number;
    composition: StockBatchCompositionRow[];
  }>;
  byAttribute?: Array<{
    type: { id: string; key: string; label: string };
    brand?: string;
    model?: string;
    label: string;
    total: number;
    composition: StockBatchCompositionRow[];
  }>;
}

export interface StockIntakeBatchDetail extends StockIntakeBatchSummary {
  unitsTruncated: boolean;
  units: StockUnit[];
}

export interface StockUnitQuery extends ListQuery {
  typeKey?: string;
  status?: StockUnitStatus;
  holderUserId?: string;
  intakeBatchId?: string;
  /** Default newest. Use oldest for FIFO assign preview. */
  sort?: "newest" | "oldest";
  /** Scope to caller's usable stock (admin: warehouse + self-held). */
  mine?: boolean;
}

export type AssignmentPreviewRowStatus =
  | "ready"
  | "not_found"
  | "wrong_type"
  | "not_in_warehouse"
  | "held_by_other"
  | "pending_assignment"
  | "duplicate_in_paste";

export interface AssignmentPreviewRow {
  serial: string;
  status: AssignmentPreviewRowStatus;
  unitId?: string;
  detail?: string;
}

export interface AssignmentPreview {
  type: { id: string; key: string; label: string };
  total: number;
  ready: number;
  blocked: number;
  rows: AssignmentPreviewRow[];
  readyUnitIds: string[];
}

export interface CreateStockTypeInput {
  key: string;
  label: string;
  description?: string;
  enabled?: boolean;
  sortOrder?: number;
}

export interface UpdateStockTypeInput {
  label?: string;
  description?: string | null;
  enabled?: boolean;
  sortOrder?: number;
}

export const STOCK_UNIT_STATUS_OPTIONS: FilterOption[] = [
  { value: "in_warehouse", label: "In warehouse" },
  { value: "in_transit", label: "In transit" },
  { value: "with_holder", label: "With holder" },
  { value: "sold", label: "Sold" },
  { value: "replaced_out", label: "Replaced out" },
  { value: "returned_by_customer", label: "Customer return" },
  { value: "damaged", label: "Faulty queue" },
  { value: "returned_to_supplier", label: "Returned to supplier" },
  { value: "written_off", label: "Deactivated" },
];

export function canManageStock(viewer?: SessionUser | null) {
  return (
    viewer?.role === "ADMIN" || viewer?.role === "OPERATIONS_MANAGER"
  );
}

export function canUseMyStock(viewer?: SessionUser | null) {
  return (
    viewer?.role === "ADMIN" ||
    viewer?.role === "TERRITORY_COORDINATOR" ||
    viewer?.role === "COMMUNITY_OPPORTUNITY_ASSOCIATE"
  );
}

export function canPeerAssignStock(viewer?: SessionUser | null) {
  return (
    viewer?.role === "TERRITORY_COORDINATOR" ||
    viewer?.role === "COMMUNITY_OPPORTUNITY_ASSOCIATE"
  );
}

export function transferStatusLabel(status: StockTransferStatus) {
  switch (status) {
    case "draft":
      return "Draft";
    case "pending":
      return "Pending confirmation";
    case "accepted":
      return "Accepted";
    case "partially_accepted":
      return "Partially accepted";
    case "declined":
      return "Declined";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

export function transferStatusTone(status: StockTransferStatus): StatusTone {
  switch (status) {
    case "draft":
      return "neutral";
    case "pending":
      return "warning";
    case "accepted":
      return "success";
    case "partially_accepted":
      return "info";
    case "declined":
      return "danger";
    case "cancelled":
      return "inactive";
    default:
      return "neutral";
  }
}

/** Human-readable contents for serialized or quantity transfers. */
export function formatTransferContents(
  transfer: Pick<
    StockTransfer,
    "isQuantity" | "quantity" | "itemCount" | "type" | "items"
  >,
): string {
  if (transfer.isQuantity || (transfer.quantity && transfer.items.length === 0)) {
    const qty = transfer.quantity ?? transfer.itemCount;
    const label = transfer.type?.label ?? "items";
    return `${qty.toLocaleString()}× ${label}`;
  }
  if (transfer.items.length === 0) {
    return `${transfer.itemCount} device${transfer.itemCount === 1 ? "" : "s"}`;
  }
  const byType = new Map<string, number>();
  for (const item of transfer.items) {
    byType.set(item.typeLabel, (byType.get(item.typeLabel) ?? 0) + 1);
  }
  if (byType.size === 1) {
    const [label, count] = [...byType.entries()][0]!;
    return `${count}× ${label}`;
  }
  return `${transfer.itemCount} devices`;
}

export function isQuantityTransfer(
  transfer: Pick<StockTransfer, "isQuantity" | "quantity" | "items">,
): boolean {
  return Boolean(
    transfer.isQuantity || (transfer.quantity && transfer.items.length === 0),
  );
}

export function stockStatusLabel(status: StockUnitStatus) {
  return (
    STOCK_UNIT_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status
  );
}

export function stockStatusTone(status: StockUnitStatus): StatusTone {
  switch (status) {
    case "in_warehouse":
      return "info";
    case "in_transit":
      return "warning";
    case "with_holder":
      return "success";
    case "sold":
      return "success";
    case "replaced_out":
      return "warning";
    case "returned_by_customer":
      return "warning";
    case "damaged":
      return "danger";
    case "returned_to_supplier":
      return "warning";
    case "written_off":
      return "inactive";
    default:
      return "neutral";
  }
}

export function stockMovementLabel(type: StockMovementType) {
  const labels: Record<StockMovementType, string> = {
    intake: "Intake",
    assign: "Assign",
    accept: "Accept",
    decline: "Decline",
    sale: "Sale",
    replacement: "Replacement",
    customer_return: "Customer return",
    return_to_office: "Return to office",
    confirm_return: "Confirm return",
    adjust: "Adjust",
    return_to_supplier: "Return to supplier",
    write_off: "Deactivate",
  };
  return labels[type] ?? type;
}

/** Split pasted serials (newline / comma / semicolon). */
export function parseSerialList(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getStockOverview(): Promise<StockOverview> {
  return apiRequest<StockOverview>("/stock/overview");
}

export function getStockTypes(opts?: {
  includeDisabled?: boolean;
}): Promise<StockItemType[]> {
  return apiRequest<StockItemType[]>("/stock/types", {
    query: {
      includeDisabled: opts?.includeDisabled ? "true" : undefined,
    },
  });
}

export function createStockType(
  input: CreateStockTypeInput,
): Promise<MutationResult<StockItemType>> {
  return runMutation(() =>
    apiRequest<StockItemType>("/stock/types", {
      method: "POST",
      body: input,
    }),
  );
}

export function updateStockType(
  key: string,
  input: UpdateStockTypeInput,
): Promise<MutationResult<StockItemType>> {
  return runMutation(() =>
    apiRequest<StockItemType>(`/stock/types/${encodeURIComponent(key)}`, {
      method: "PATCH",
      body: input,
    }),
  );
}

export type AddStockAttributeOptionInput = {
  fieldKey: string;
  value: string;
  label?: string;
};

export type AddStockAttributeOptionResult = {
  type: StockItemType;
  option: { value: string; label: string };
  created: boolean;
};

/** Persist a custom select option (e.g. phone model) onto a stock type. */
export function addStockAttributeOption(
  typeKey: string,
  input: AddStockAttributeOptionInput,
): Promise<MutationResult<AddStockAttributeOptionResult>> {
  return runMutation(() =>
    apiRequest<AddStockAttributeOptionResult>(
      `/stock/types/${encodeURIComponent(typeKey)}/attribute-options`,
      {
        method: "POST",
        body: input,
      },
    ),
  );
}

export function getStockUnits(
  query: StockUnitQuery = {},
): Promise<Paginated<StockUnit>> {
  const { mine, ...rest } = query;
  return apiRequestList<StockUnit>("/stock/units", {
    query: {
      ...rest,
      mine: mine ? "true" : undefined,
    },
  });
}

export function getStockUnit(id: string): Promise<StockUnitDetail> {
  return apiRequest<StockUnitDetail>(`/stock/units/${encodeURIComponent(id)}`);
}

export type StockUnitEditReason =
  | "intake_typo"
  | "data_correction"
  | "relabel"
  | "serial_replacement";

export const STOCK_UNIT_EDIT_REASON_OPTIONS: FilterOption[] = [
  { value: "intake_typo", label: "Intake typo" },
  { value: "data_correction", label: "Data correction" },
  { value: "relabel", label: "Relabel / attribute fix" },
  { value: "serial_replacement", label: "Serial replacement" },
];

export function updateStockUnit(
  id: string,
  input: {
    serial?: string;
    attributes?: Record<string, string> | null;
    condition?: string | null;
    notes?: string | null;
    reasonCode: StockUnitEditReason;
    note: string;
  },
): Promise<MutationResult<StockUnitDetail>> {
  return runMutation(() =>
    apiRequest<StockUnitDetail>(
      `/stock/units/${encodeURIComponent(id)}`,
      { method: "PATCH", body: input },
    ),
  );
}

export type StockIntakeLineInput = {
  typeKey: string;
  serials?: string[];
  quantity?: number;
  condition?: string;
  attributes?: Record<string, string>;
};

export function previewStockIntake(input: {
  typeKey?: string;
  serials?: string[];
  quantity?: number;
  lines?: Array<{ typeKey: string; serials?: string[]; quantity?: number }>;
}): Promise<MutationResult<IntakePreview>> {
  return runMutation(() =>
    apiRequest<IntakePreview>("/stock/intake/preview", {
      method: "POST",
      body: input,
    }),
  );
}

export function intakeStockUnits(input: {
  typeKey?: string;
  serials?: string[];
  quantity?: number;
  condition?: string;
  attributes?: Record<string, string>;
  notes?: string;
  label?: string;
  supplierRef?: string;
  receivedAt?: string;
  lines?: StockIntakeLineInput[];
}): Promise<MutationResult<IntakeResult>> {
  return runMutation(() =>
    apiRequest<IntakeResult>("/stock/intake", {
      method: "POST",
      body: input,
    }),
  );
}

export interface StockBalanceSummaryRow {
  type: {
    id: string;
    key: string;
    label: string;
    trackingMode?: StockTrackingMode;
  };
  holderUserId: string | null;
  quantity: number;
  scope: "mine" | "warehouse";
}

export function getStockBalances(query: {
  typeKey?: string;
  mine?: boolean;
} = {}): Promise<StockBalanceSummaryRow[]> {
  return apiRequest<StockBalanceSummaryRow[]>("/stock/balances", {
    query: {
      typeKey: query.typeKey,
      mine: query.mine ? "true" : undefined,
    },
  });
}

export function createQuantityStockReturn(input: {
  typeKey: string;
  quantity: number;
  reasonCode: ReturnReasonCode;
  note?: string;
  submit?: boolean;
}): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>("/stock/transfers/quantity-returns", {
      method: "POST",
      body: input,
    }),
  );
}

export function formatUnitAttributes(
  attrs?: Record<string, unknown> | null,
): string | null {
  if (!attrs) return null;
  const category =
    typeof attrs.category === "string" ? attrs.category.trim() : "";
  if (category) return category;
  const brand = typeof attrs.brand === "string" ? attrs.brand.trim() : "";
  const model = typeof attrs.model === "string" ? attrs.model.trim() : "";
  if (brand && model) return `${brand} · ${model}`;
  if (brand) return brand;
  if (model) return model;
  return null;
}

/** e.g. `Router (HBB)` or `Smartphone · Samsung · A17`. */
export function formatStockTypeLabel(
  typeLabel: string,
  attrs?: Record<string, unknown> | null,
): string {
  if (!attrs) return typeLabel;
  const category =
    typeof attrs.category === "string" ? attrs.category.trim() : "";
  if (category) return `${typeLabel} (${category})`;
  const detail = formatUnitAttributes(attrs);
  return detail ? `${typeLabel} · ${detail}` : typeLabel;
}

export function getStockIntakeBatches(
  query: ListQuery & { typeKey?: string } = {},
): Promise<Paginated<StockIntakeBatchSummary>> {
  return apiRequestList<StockIntakeBatchSummary>("/stock/intake-batches", {
    query: {
      page: query.page,
      pageSize: query.pageSize,
      search: query.search,
      typeKey: query.typeKey,
    },
  });
}

export function getStockIntakeBatch(
  id: string,
): Promise<StockIntakeBatchDetail> {
  return apiRequest<StockIntakeBatchDetail>(
    `/stock/intake-batches/${encodeURIComponent(id)}`,
  );
}

export function getFaultyQueue(
  query: ListQuery & { typeKey?: string } = {},
): Promise<Paginated<StockUnit>> {
  return apiRequestList<StockUnit>("/stock/faulty", {
    query: {
      page: query.page,
      pageSize: query.pageSize,
      search: query.search,
      typeKey: query.typeKey,
    },
  });
}

export function confirmFaultyUnits(input: {
  unitIds: string[];
  note?: string;
}): Promise<MutationResult<{ confirmed: number }>> {
  return runMutation(() =>
    apiRequest<{ confirmed: number }>("/stock/faulty/confirm", {
      method: "POST",
      body: input,
    }),
  );
}

export function disposeFaultyUnits(input: {
  unitIds: string[];
  action: "return_to_supplier" | "deactivate";
  note?: string;
  supplierRef?: string;
}): Promise<
  MutationResult<{
    disposed: number;
    action: "return_to_supplier" | "deactivate";
    status: StockUnitStatus;
  }>
> {
  return runMutation(() =>
    apiRequest<{
      disposed: number;
      action: "return_to_supplier" | "deactivate";
      status: StockUnitStatus;
    }>("/stock/faulty/dispose", {
      method: "POST",
      body: input,
    }),
  );
}

export function getMyStockOverview(): Promise<StockOverview> {
  return apiRequest<StockOverview>("/stock/mine/overview");
}

export function getAssignableHolders(): Promise<StockAssignableHolder[]> {
  return apiRequest<StockAssignableHolder[]>("/stock/holders");
}

export function getHolderBreakdown(): Promise<StockHolderBreakdownRow[]> {
  return apiRequest<StockHolderBreakdownRow[]>("/stock/holders/breakdown");
}

export interface StockHolderOverview extends StockHolderBreakdownRow {
  holder: StockHolderBreakdownRow["holder"] & { status?: string };
  quantityBalances: StockQuantityBalanceRow[];
}

/** One holder's on-hand counts plus SIM quantity pools (Admin/Ops). */
export function getHolderOverview(userId: string): Promise<StockHolderOverview> {
  return apiRequest<StockHolderOverview>(
    `/stock/holders/${encodeURIComponent(userId)}/overview`,
  );
}

export function getHolderUnits(
  userId: string,
  query?: {
    status?: "with_holder" | "in_transit" | "all_unsold";
    typeKey?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  },
): Promise<HolderUnitsResult> {
  return apiRequest<HolderUnitsResult>(`/stock/holders/${userId}/units`, {
    query,
  });
}

export function previewStockAssignment(input: {
  typeKey: string;
  serials: string[];
}): Promise<AssignmentPreview> {
  return apiRequest<AssignmentPreview>("/stock/transfers/assignments/preview", {
    method: "POST",
    body: input,
  });
}

export function createStockAssignment(input: {
  toUserId: string;
  unitIds?: string[];
  typeKey?: string;
  quantity?: number;
  note?: string;
  reasonCode?: string;
}): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>("/stock/transfers/assignments", {
      method: "POST",
      body: input,
    }),
  );
}

export function getStockTransfers(query: {
  page?: number;
  pageSize?: number;
  status?: StockTransferStatus;
  kind?: "assignment" | "return";
  toUserId?: string;
  fromUserId?: string;
  /** Match either assignee or sender. */
  userId?: string;
  search?: string;
  createdFrom?: string;
  createdTo?: string;
  sort?: "newest" | "oldest";
  mine?: boolean;
  direction?: "incoming" | "outgoing";
} = {}): Promise<Paginated<StockTransfer>> {
  return apiRequestList<StockTransfer>("/stock/transfers", {
    query: {
      ...query,
      mine: query.mine ? "true" : undefined,
    },
  });
}

export function getStockTransfer(id: string): Promise<StockTransfer> {
  return apiRequest<StockTransfer>(
    `/stock/transfers/${encodeURIComponent(id)}`,
  );
}

export function acceptStockTransfer(
  id: string,
): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>(
      `/stock/transfers/${encodeURIComponent(id)}/accept`,
      { method: "POST", body: {} },
    ),
  );
}

export function declineStockTransfer(
  id: string,
  input?: { note?: string },
): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>(
      `/stock/transfers/${encodeURIComponent(id)}/decline`,
      { method: "POST", body: input ?? {} },
    ),
  );
}

export function cancelStockAssignment(
  id: string,
  input?: { note?: string },
): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>(
      `/stock/transfers/${encodeURIComponent(id)}/cancel-assignment`,
      { method: "POST", body: input ?? {} },
    ),
  );
}

export function respondStockTransfer(
  id: string,
  input: {
    decisions: Array<{
      itemId: string;
      decision: Exclude<StockTransferItemDecision, "pending">;
      note?: string;
    }>;
    note?: string;
  },
): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>(
      `/stock/transfers/${encodeURIComponent(id)}/respond`,
      { method: "POST", body: input },
    ),
  );
}

export type AvailableStockUnit = {
  id: string;
  serial: string;
  status: StockUnitStatus;
  condition?: string;
  type: { id: string; key: string; label: string };
  holder: StockHolder | null;
};

export function getAvailableStockUnits(query: {
  page?: number;
  pageSize?: number;
  typeKey?: string;
  search?: string;
  holderUserId?: string;
} = {}): Promise<Paginated<AvailableStockUnit>> {
  return apiRequestList<AvailableStockUnit>("/stock/available", {
    query: { ...query },
  });
}

export type CustomerReturnReason =
  | "stopped_paying"
  | "faulty"
  | "cancelled"
  | "other";

export function customerReturnStockUnit(
  id: string,
  input: {
    reasonCode: CustomerReturnReason;
    condition?: string;
    note?: string;
  },
): Promise<
  MutationResult<{
    id: string;
    serial: string;
    status: "returned_by_customer";
    type: { id: string; key: string; label: string };
  }>
> {
  return runMutation(() =>
    apiRequest(`/stock/units/${encodeURIComponent(id)}/customer-return`, {
      method: "POST",
      body: input,
    }),
  );
}

export function replaceStockUnit(input: {
  newUnitId: string;
  oldUnitId?: string;
  oldSerialManual?: string;
  clientRefType?: "coa_evidence_client" | "sale";
  clientRefId?: string;
  note?: string;
}): Promise<
  MutationResult<{
    replacementId: string;
    newUnit: { id: string; serial: string; status: "sold" };
    oldUnit: { id: string; serial: string; status: "returned_by_customer" };
    message: string;
  }>
> {
  return runMutation(() =>
    apiRequest("/stock/units/replace", {
      method: "POST",
      body: input,
    }),
  );
}

export function createStockReturn(input: {
  unitIds: string[];
  reasonCode: ReturnReasonCode;
  note?: string;
  submit?: boolean;
  items?: Array<{ unitId: string; condition?: string; note?: string }>;
}): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>("/stock/transfers/returns", {
      method: "POST",
      body: input,
    }),
  );
}

export function updateStockReturn(
  id: string,
  input: {
    reasonCode?: ReturnReasonCode;
    note?: string | null;
    unitIds?: string[];
    items?: Array<{
      unitId: string;
      condition?: string | null;
      decision?: StockTransferItemDecision;
      decisionNote?: string | null;
    }>;
  },
): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>(
      `/stock/transfers/${encodeURIComponent(id)}/return`,
      { method: "PATCH", body: input },
    ),
  );
}

export function submitStockReturn(
  id: string,
): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>(
      `/stock/transfers/${encodeURIComponent(id)}/submit`,
      { method: "POST", body: {} },
    ),
  );
}

export function confirmStockReturn(
  id: string,
  input?: { note?: string },
): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>(
      `/stock/transfers/${encodeURIComponent(id)}/confirm`,
      { method: "POST", body: input ?? {} },
    ),
  );
}

export function commentStockReturn(
  id: string,
  input: { note: string },
): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>(
      `/stock/transfers/${encodeURIComponent(id)}/comment`,
      { method: "POST", body: input },
    ),
  );
}

export function cancelStockReturn(
  id: string,
  input?: { note?: string },
): Promise<MutationResult<StockTransfer>> {
  return runMutation(() =>
    apiRequest<StockTransfer>(
      `/stock/transfers/${encodeURIComponent(id)}/cancel`,
      { method: "POST", body: input ?? {} },
    ),
  );
}

export interface StockReportsWorkspace {
  total: number;
  byStatus: Record<StockUnitStatus, number>;
  agingDays: number;
  agingCount: number;
  lowStockCount: number;
  lowStock: Array<{
    type: { id: string; key: string; label: string };
    inWarehouse: number;
    threshold: number;
    isLow: boolean;
  }>;
  discrepancies: {
    openReturns: number;
    declinedAssignments: number;
    flaggedItems: number;
    damagedUnits: number;
    total: number;
  };
}

export interface StockAgingReport {
  days: number;
  total: number;
  rows: Array<{
    id: string;
    serial: string;
    status: StockUnitStatus;
    condition?: string;
    type: { id: string; key: string; label: string };
    holder: StockHolder | null;
    heldSince: string;
    ageDays: number;
  }>;
}

export interface StockLowStockReport {
  totalTypes: number;
  lowCount: number;
  rows: Array<{
    type: { id: string; key: string; label: string };
    inWarehouse: number;
    threshold: number;
    isLow: boolean;
    deficit: number;
  }>;
}

export interface StockDiscrepancies {
  declinedAssignments: Array<{
    id: string;
    status: StockTransferStatus;
    toUser: StockHolder;
    createdBy: { id: string; name: string; email: string };
    reasonCode?: string;
    note?: string;
    flaggedItemCount: number;
    updatedAt: string;
    createdAt: string;
  }>;
  openReturns: Array<{
    id: string;
    status: StockTransferStatus;
    revision: number;
    fromUser: StockHolder | null;
    createdBy: { id: string; name: string; email: string };
    reasonCode?: string;
    itemCount: number;
    updatedAt: string;
    createdAt: string;
  }>;
  flaggedSerials: Array<{
    itemId: string;
    decision: StockTransferItemDecision;
    decisionNote?: string;
    serial: string;
    typeKey: string;
    typeLabel: string;
    transfer: {
      id: string;
      kind: "assignment" | "return";
      status: StockTransferStatus;
      updatedAt: string;
    };
    unit: {
      id: string;
      serial: string;
      status: StockUnitStatus;
      type: { key: string; label: string };
    };
    updatedAt: string;
  }>;
  damagedUnits: Array<{
    id: string;
    serial: string;
    condition?: string;
    notes?: string;
    type: { id: string; key: string; label: string };
    holder: StockHolder | null;
    updatedAt: string;
  }>;
}

export interface StockCatalogCompositionRow {
  status: StockUnitStatus;
  label: string;
  count: number;
  percent: number;
}

export interface StockCatalogReport {
  total: number;
  composition: StockCatalogCompositionRow[];
  byType: Array<{
    type: { id: string; key: string; label: string };
    enabled: boolean;
    total: number;
    composition: StockCatalogCompositionRow[];
  }>;
  byAttribute: Array<{
    type: { id: string; key: string; label: string };
    brand?: string;
    model?: string;
    label: string;
    total: number;
    composition: StockCatalogCompositionRow[];
  }>;
}

export function getStockReportsWorkspace(agingDays = 30): Promise<StockReportsWorkspace> {
  return apiRequest<StockReportsWorkspace>("/stock/reports", {
    query: { agingDays },
  });
}

export function getStockCatalogReport(): Promise<StockCatalogReport> {
  return apiRequest<StockCatalogReport>("/stock/reports/catalog");
}

export function getStockAgingReport(opts?: {
  days?: number;
  status?: "with_holder" | "in_transit" | "returned_by_customer";
}): Promise<StockAgingReport> {
  return apiRequest<StockAgingReport>("/stock/reports/aging", {
    query: { ...opts },
  });
}

export function getStockLowStockReport(): Promise<StockLowStockReport> {
  return apiRequest<StockLowStockReport>("/stock/reports/low-stock");
}

export function getStockDiscrepancies(): Promise<StockDiscrepancies> {
  return apiRequest<StockDiscrepancies>("/stock/reports/discrepancies");
}

export type StockSaleSource = "stock" | "commercial_sale" | "legacy_evidence";

export interface StockSaleRow {
  id: string;
  soldAt: string;
  type: { id: string; key: string; label: string };
  serial: string;
  unitId: string | null;
  attributes: Record<string, unknown> | null;
  brand?: string;
  model?: string;
  attributeLabel?: string | null;
  seller: {
    id: string;
    name: string;
    email: string;
    role: string;
    workingDistrict?: string;
  } | null;
  client: {
    id: string;
    fullName: string;
    phone?: string;
    simNumber?: string;
    variantKey?: string;
    entryId: string;
    gpsLat?: number;
    gpsLng?: number;
    hasGpsPhoto?: boolean;
    evidenceFiles?: Array<{
      id: string;
      originalName: string;
      contentType: string;
    }>;
  } | null;
  refType?: string;
  refId?: string;
  note?: string;
  /** stock = serial consumed; others = historical logs without stock link */
  source?: StockSaleSource;
  /** Legacy COA evidence file id for document viewer. */
  evidenceFileId?: string;
}

export interface StockSalesReport {
  from: string;
  to: string;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  summary: {
    total: number;
    bySource?: {
      stock: number;
      commercial_sale: number;
      legacy_evidence: number;
    };
    nonSerialized?: number;
    byType: Array<{ typeKey: string; typeLabel: string; count: number }>;
    bySmartphoneModel: Array<{ model: string; count: number }>;
  };
  data: StockSaleRow[];
}

export function getStockSalesReport(query: {
  from: string;
  to: string;
  typeKey?: string;
  holderUserId?: string;
  brand?: string;
  model?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<StockSalesReport> {
  return apiRequest<StockSalesReport>("/stock/reports/sales", { query });
}

export async function downloadStockSalesCsv(query: {
  from: string;
  to: string;
  typeKey?: string;
  holderUserId?: string;
  brand?: string;
  model?: string;
  search?: string;
}): Promise<void> {
  const url = new URL(`${API_BASE_URL}/api/v1/stock/reports/sales/export.csv`);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  const res = await fetch(url.toString(), { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download =
    res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ??
    `stock-sales-${query.from}_to_${query.to}.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

export async function downloadStockExportCsv(query: {
  kind: "units" | "by_holder" | "movements" | "intake_batches" | "catalog";
  typeKey?: string;
  holderUserId?: string;
  status?: StockUnitStatus;
  days?: number;
  batchId?: string;
}): Promise<void> {
  const url = new URL(`${API_BASE_URL}/api/v1/stock/reports/export.csv`);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  const res = await fetch(url.toString(), { credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download =
    res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ??
    `stock-${query.kind}.csv`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

export function sendStockDigest(): Promise<
  MutationResult<{ recipients: number; delivered: number }>
> {
  return runMutation(() =>
    apiRequest<{ recipients: number; delivered: number }>(
      "/stock/reports/digest",
      { method: "POST", body: {} },
    ),
  );
}
