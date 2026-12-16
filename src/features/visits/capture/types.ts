import type { UploadedVisitPhoto } from "@/lib/api";
import type {
  Coordinates,
  ServiceLine,
  VisitBrandingChecklist,
} from "@/types";
import { DEFAULT_BRANDING_CHECKLIST } from "@/lib/visits/checklist";

export const CAPTURE_STEPS = [
  "Agent",
  "GPS",
  "Branding",
  "Evidence",
  "Review",
] as const;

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
  branding: VisitBrandingChecklist;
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
