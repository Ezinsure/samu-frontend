import type { AppRole } from "@/types";
import { findNavItem, isNavItemLocked } from "@/lib/navigation";

export {
  getTerritoryTree,
  getTerritoryWorkspace,
  assignTerritoryCoordinator,
  getTerritoryCoordinators,
  canManageTerritories,
} from "@/lib/api/territories";
export type {
  TerritoryNode,
  TerritoryWorkspace,
  TerritoryAssignment,
  TerritoryCoordinator,
  TerritoryTreeResult,
} from "@/lib/api/territories";

export {
  getAgents,
  getAgentById,
  getAgentDetail,
  getAgentFilterOptions,
  createAgent,
  updateAgent,
  createAgentPortalAccount,
  bulkCreateAgentPortalAccounts,
  getAgentPerformance,
  canViewAgentPerformance,
  getPerformanceReport,
  downloadPerformanceReportCsv,
  canCreateAgents,
  canManageAgents,
  canExportAgents,
  downloadAgentNetworkCsv,
  agentStatusTone,
  complianceTone,
  complianceLabel,
  DEFAULT_AGENT_SERVICES,
} from "@/lib/api/agents";
export type {
  AgentQuery,
  AgentExportQuery,
  AgentDetail,
  AgentInput,
  AgentAssignment,
  AgentRow,
  AgentFilterOptions,
  AgentMutationResult,
  AgentPerformance,
  AgentPerformanceRow,
  PerformanceReport,
  PerformanceReportQuery,
  PerformanceReportSortBy,
  BulkPortalSummary,
  BulkPortalResult,
} from "@/lib/api/agents";

export {
  getVisits,
  getVisitDetail,
  getVisitFilterOptions,
  uploadVisitPhoto,
  createVisit,
  canCaptureVisits,
  canViewAllVisits,
} from "@/lib/api/visits";
export type {
  VisitQuery,
  VisitListItem,
  VisitDetail,
  VisitFilterOptions,
  VisitCaptureInput,
  UploadedVisitPhoto,
} from "@/lib/api/visits";
export {
  distanceMeters,
  evaluateGpsValidation,
  simulateNearAgentLocation,
  simulateFarAgentLocation,
} from "@/lib/visits/gps";
export {
  validationTone,
  validationLabel,
  confirmationTone,
  confirmationLabel,
  VISIT_PURPOSES,
  INTERNET_TYPES,
} from "@/lib/visits/presentation";

export {
  getFraudFlags,
  getFraudDetail,
  getFraudFilterOptions,
  reviewFraudFlag,
  canReviewFraud,
  canViewFraud,
  fraudStatusTone,
  fraudStatusLabel,
  severityTone,
} from "@/lib/api/fraud";
export type {
  FraudQuery,
  FraudListItem,
  FraudDetail,
  FraudFilterOptions,
  FraudReviewAction,
} from "@/lib/api/fraud";

export {
  getDashboardAnalytics,
  defaultDashboardFilters,
} from "@/lib/api/dashboard";
export type {
  DashboardAnalytics,
  DashboardFilters,
} from "@/lib/api/dashboard";

export {
  getMonthlyReports,
  getMonthlyReportWorkspace,
  getReportFilterOptions,
  createMonthlyReport,
  saveMonthlyReportDraft,
  submitMonthlyReport,
  requestReportChanges,
  refreshReportKpis,
  canReviewReport,
  canCreateReport,
} from "@/lib/api/monthly-reports";
export type {
  MonthlyReportQuery,
  MonthlyReportListItem,
  MonthlyReportFilterOptions,
  MonthlyReportWorkspace,
  MonthlyReportDraftInput,
} from "@/lib/api/monthly-reports";
export {
  NARRATIVE_PROMPTS,
  KPI_LABELS,
  EDITABLE_STATUSES,
  AWAITING_REVIEW_STATUSES,
  SCORABLE_STATUSES,
  REPORT_STATUS_OPTIONS,
  reportStatusTone,
  reportStatusLabel,
  currentPeriod,
  previousPeriod,
} from "@/lib/reports/presentation";

export {
  getScorecards,
  getScorecardWorkspace,
  saveScorecardDraft,
  submitScorecard,
  ensureScorecardForReport,
  canEvaluateScorecards,
  canViewScorecards,
} from "@/lib/api/scorecards";
export type {
  ScorecardQuery,
  ScorecardListItem,
  ScorecardWorkspace,
  ScorecardDraftInput,
} from "@/lib/api/scorecards";
export {
  calculateWeightedTotal,
  suggestDecision,
  decisionTone,
  buildBreakdown,
  SCORECARD_CRITERIA,
  SCORECARD_DECISION_RANGES,
} from "@/lib/scorecards/scoring";

export {
  getMapWorkspace,
  defaultMapFilters,
} from "@/lib/api/maps";
export type {
  MapFilters,
  MapAgentPoint,
  MapWorkspace,
} from "@/lib/api/maps";

export {
  getAnalyticsWorkspace,
} from "@/lib/api/analytics";
export type {
  AnalyticsWorkspace,
} from "@/lib/api/analytics";

export * from "@/lib/api/coap";
export * from "@/lib/api/users";
export {
  getCoaMetrics,
  updateCoaMetric,
  canManageCoaMetrics,
  evidenceTypeLabel,
} from "@/lib/api/coa-metrics";
export type {
  CoaMetric,
  CoaEvidenceType,
  UpdateCoaMetricInput,
} from "@/lib/api/coa-metrics";
export {
  getStockOverview,
  getMyStockOverview,
  getStockTypes,
  getStockUnits,
  getStockUnit,
  previewStockIntake,
  intakeStockUnits,
  getStockIntakeBatches,
  getStockIntakeBatch,
  getFaultyQueue,
  confirmFaultyUnits,
  disposeFaultyUnits,
  createStockType,
  updateStockType,
  getAssignableHolders,
  getHolderBreakdown,
  createStockAssignment,
  getStockBalances,
  getStockTransfers,
  getStockTransfer,
  acceptStockTransfer,
  declineStockTransfer,
  respondStockTransfer,
  getAvailableStockUnits,
  customerReturnStockUnit,
  createStockReturn,
  createQuantityStockReturn,
  isQuantityTrackedType,
  updateStockReturn,
  submitStockReturn,
  confirmStockReturn,
  commentStockReturn,
  cancelStockReturn,
  getStockReportsWorkspace,
  getStockCatalogReport,
  getStockAgingReport,
  getStockLowStockReport,
  getStockDiscrepancies,
  downloadStockExportCsv,
  sendStockDigest,
  canManageStock,
  canUseMyStock,
  stockStatusLabel,
  stockStatusTone,
  stockMovementLabel,
  transferStatusLabel,
  transferStatusTone,
  parseSerialList,
  STOCK_UNIT_STATUS_OPTIONS,
} from "@/lib/api/stock";
export type {
  StockItemType,
  StockUnit,
  StockUnitDetail,
  StockOverview,
  StockUnitStatus,
  StockTransfer,
  StockHolderBreakdownRow,
  IntakePreview,
  IntakeResult,
  StockIntakeBatchSummary,
  StockIntakeBatchDetail,
  StockUnitQuery,
} from "@/lib/api/stock";
export {
  getMyCoaProgress,
  listCoaEntries,
  createCoaEntry,
  deleteCoaEntry,
  deleteCoaClient,
  uploadCoaEvidenceFile,
  getCoaEvidenceFileUrl,
  deleteCoaEvidenceFile,
  getAdminCoaMonthReport,
  getAdminCoaDetail,
  downloadAdminCoaReportCsv,
  CLIENT_FIELD_REQUIREMENTS,
} from "@/lib/api/coa-performance";
export type {
  CoaProgress,
  CoaProgressRow,
  CoaPerformanceEntry,
  CoaEvidenceClient,
  ClientRowInput,
  AdminCoaMonthReport,
  AdminCoaReportRow,
  AdminCoaDetail,
} from "@/lib/api/coa-performance";

export {
  listPartnerApplicants,
  getPartnerApplicantsSummary,
  downloadPartnerApplicantsCsv,
  startPartnerVerification,
  getPartnerVerificationRun,
  listPartnerVerificationRuns,
  getPartnerVerifyContract,
  partnerVerificationLabel,
  partnerVerificationTone,
  partnerRunStatusTone,
} from "@/lib/api/partners";
export type {
  PartnerApplicant,
  PartnerApplicantsList,
  PartnerApplicantsSummary,
  PartnerVerificationStatus,
  PartnerVerificationRun,
  PartnerVerifyContract,
} from "@/lib/api/partners";

export {
  getSettings,
  updateSettings,
  canEditSettings,
  canViewSettings,
} from "@/lib/api/settings";
export type {
  SystemSettingsView,
  SystemSettingsPatch,
} from "@/lib/api/settings";

export { getAuditLogs, getAuditFilterOptions } from "@/lib/api/audit";
export type {
  AuditQuery,
  AuditLogItem,
  AuditFilterOptions,
} from "@/lib/api/audit";

export {
  getMessagingStatus,
  getMessages,
  sendSms,
  canUseMessaging,
  messageStatusTone,
  messageStatusLabel,
} from "@/lib/api/messaging";
export type {
  MessageQuery,
  MessageStatus,
  OutboxMessage,
  MessagingStatus,
  SendSmsInput,
} from "@/lib/api/messaging";

export function canAccessPath(role: AppRole, pathname: string): boolean {
  if (role === "AGENT") {
    return (
      pathname === "/agent" ||
      pathname.startsWith("/agent/") ||
      pathname === "/profile" ||
      pathname.startsWith("/profile/") ||
      pathname === "/app-feedback" ||
      pathname.startsWith("/app-feedback/") ||
      pathname.startsWith("/training/attend/")
    );
  }

  if (role === "IREMBO_PARTNER") {
    const allowed = [
      "/irembo",
      "/agents",
      "/visits",
      "/broadcasts",
      "/training", // read-only attendance reports
      "/profile",
      "/app-feedback",
    ];
    // The /training/attend/ check-in page is agent-only.
    if (pathname.startsWith("/training/attend/")) return false;
    // /irembo/* (evaluations, visit-forms, movements, …) covered by /irembo prefix.
    return allowed.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
  }

  const effectiveRole: AppRole =
    role === "OPERATIONS_MANAGER" || role === "MD_VIEWER" ? "ADMIN" : role;

  // Prefer nav metadata (includes locked + role gates).
  const item = findNavItem(pathname);
  if (item) {
    if (isNavItemLocked(item, effectiveRole)) return false;
    if (item.roles && !item.roles.includes(effectiveRole)) return false;
    return true;
  }

  const restricted: Record<string, AppRole[]> = {
    "/territories": ["ADMIN"],
    "/analytics": ["ADMIN"],
    "/messaging": ["ADMIN"],
    "/broadcasts": ["ADMIN", "IREMBO_PARTNER"],
    "/reports": ["ADMIN"],
    "/users": ["ADMIN"],
    "/fraud": ["ADMIN"],
    "/settings": ["ADMIN"],
    "/audit": ["ADMIN"],
    "/design-system": ["ADMIN"],
    "/coa-performance": ["ADMIN"],
    "/coa-metrics": ["ADMIN"],
    "/partners": ["ADMIN"],
    "/inventory": ["ADMIN"],
    "/my-stock": [
      "ADMIN",
      "TERRITORY_COORDINATOR",
      "COMMUNITY_OPPORTUNITY_ASSOCIATE",
    ],
    "/invite-links": [
      "ADMIN",
      "TERRITORY_COORDINATOR",
      "COMMUNITY_OPPORTUNITY_ASSOCIATE",
    ],
    "/support": ["ADMIN", "TERRITORY_COORDINATOR"],
    // Legacy bookmark → redirects to /performance
    "/field-work": ["ADMIN", "COMMUNITY_OPPORTUNITY_ASSOCIATE"],
    "/performance": [
      "ADMIN",
      "OPERATIONS_MANAGER",
      "COMMUNITY_OPPORTUNITY_ASSOCIATE",
    ],
    "/visit-coverage": ["ADMIN", "TERRITORY_COORDINATOR"],
    "/training": ["ADMIN", "TERRITORY_COORDINATOR"],
  };

  for (const [prefix, roles] of Object.entries(restricted)) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return roles.includes(effectiveRole);
    }
  }

  if (effectiveRole === "COMMUNITY_OPPORTUNITY_ASSOCIATE") {
    const allowed = [
      "/dashboard",
      "/agents",
      "/profile",
      "/field-work",
      "/performance",
      "/my-stock",
      "/invite-links",
      "/leads",
    ];
    return allowed.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
  }

  return true;
}
