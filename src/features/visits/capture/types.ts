import type { UploadedVisitPhoto } from "@/lib/api";
import type {
  Coordinates,
  ServiceLine,
  VisitBrandingChecklist,
} from "@/types";
import { DEFAULT_BRANDING_CHECKLIST } from "@/lib/visits/checklist";

/** Fixed prefix/suffix around dynamic form tabs. */
export const CAPTURE_PREFIX = ["Agent", "GPS"] as const;
export const CAPTURE_SUFFIX = ["Evidence", "Review"] as const;

/** Fallback step label when no published visit form exists. */
export const BRANDING_STEP_LABEL = "Branding";

export type FormAnswerValue =
  | string
  | string[]
  | boolean
  | number
  | null;

/** A photo that has already been uploaded; `previewUrl` is a local blob URL. */
export interface PhotoDraft {
  id: string;
  previewUrl: string;
  upload: UploadedVisitPhoto;
}

/** Form state shared by all wizard steps. */
export interface VisitDraft {
  agentId: string;
  /** Single COAP service line covered on this visit (defaults to Irembo). */
  serviceLine: ServiceLine;
  /** Used only when no published visit form template is available. */
  branding: VisitBrandingChecklist;
  /** Answers keyed by question id (published form path). */
  formAnswers: Record<string, FormAnswerValue>;
  activities: string;
  outcome: string;
  challenges: string;
  supportNeeded: string;
  photos: PhotoDraft[];
}

export const INITIAL_VISIT_DRAFT: VisitDraft = {
  agentId: "",
  serviceLine: "irembo",
  branding: { ...DEFAULT_BRANDING_CHECKLIST },
  formAnswers: {},
  activities: "",
  outcome: "",
  challenges: "",
  supportNeeded: "",
  photos: [],
};

/** Updates part of the draft. */
export type DraftChange = (patch: Partial<VisitDraft>) => void;

export type GpsStatus =
  | "idle"
  | "requesting"
  | "ready"
  | "denied"
  | "unavailable"
  | "simulated";

export interface GpsCapture {
  status: GpsStatus;
  error?: string;
  location: Coordinates | null;
  captureDevice: () => void;
  setSimulated: (location: Coordinates) => void;
}
