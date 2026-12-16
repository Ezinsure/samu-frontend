import type { AgentServices, VisitBrandingChecklist } from "@/types";

/** Yes/no readiness fields (everything on `AgentServices` except free-text/optional COAP flags). */
export type ChecklistKey = Exclude<
  keyof AgentServices,
  "internetType" | "cleanCookingTools" | "starlinkReady"
>;

export interface ChecklistGroup {
  title: string;
  /** Whether the "internet type" picker is shown in this group. */
  hasInternetType?: boolean;
  items: Array<{ key: ChecklistKey; label: string }>;
}

/** Legacy readiness checklist (pre-branding interim). Kept for historical visit detail. */
export const CHECKLIST_GROUPS: ChecklistGroup[] = [
  {
    title: "Agent readiness",
    items: [
      { key: "iremboTools", label: "Irembo tools" },
      { key: "insuranceTools", label: "Insurance tools" },
      { key: "telecomTools", label: "Telecom tools" },
      { key: "bkTools", label: "BK tools" },
    ],
  },
  {
    title: "Equipment & connectivity",
    hasInternetType: true,
    items: [
      { key: "smartphone", label: "Smartphone" },
      { key: "printer", label: "Printer" },
      { key: "internetAvailable", label: "Internet available" },
    ],
  },
  {
    title: "Visibility & commercial",
    items: [
      { key: "brandingVisible", label: "Branding visible" },
      { key: "trainedOnServices", label: "Trained on services" },
      { key: "activelySelling", label: "Actively selling" },
    ],
  },
];

export const CHECKLIST_ITEMS = CHECKLIST_GROUPS.flatMap((group) => group.items);

/** Interim branding checklist shown on capture until Irembo form templates ship. */
export const BRANDING_CHECKLIST_ITEMS: Array<{
  key: keyof VisitBrandingChecklist;
  label: string;
}> = [
  { key: "jacket", label: "Jacket" },
  { key: "badge", label: "Badge" },
  { key: "tariff", label: "Tariff" },
];

export const DEFAULT_BRANDING_CHECKLIST: VisitBrandingChecklist = {
  jacket: false,
  badge: false,
  tariff: false,
};

export function isBrandingChecklist(
  value: unknown,
): value is VisitBrandingChecklist {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.jacket === "boolean" &&
    typeof row.badge === "boolean" &&
    typeof row.tariff === "boolean" &&
    !("iremboTools" in row) &&
    row.kind !== "form"
  );
}

export function isFormChecklist(
  value: unknown,
): value is {
  kind: "form";
  templateVersionId: string;
  answers: Record<string, unknown>;
  labels?: Record<string, string>;
} {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    row.kind === "form" &&
    typeof row.templateVersionId === "string" &&
    row.answers !== null &&
    typeof row.answers === "object" &&
    !Array.isArray(row.answers)
  );
}
