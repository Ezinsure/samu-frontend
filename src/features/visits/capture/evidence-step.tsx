import { FormField } from "@/components/shared/form-field";
import { Textarea } from "@/components/ui/textarea";
import { PhotoEvidenceField } from "./photo-evidence-field";
import type { DraftChange, VisitDraft } from "./types";

interface EvidenceStepProps {
  draft: VisitDraft;
  onChange: DraftChange;
}

/** Step 4: what happened, plus photo evidence. */
export function EvidenceStep({ draft, onChange }: EvidenceStepProps) {
  return (
    <>
      <p className="text-sm text-foreground-secondary">
        Fields marked with <span className="text-[var(--samu-danger)]">*</span>{" "}
        are required. Others are optional.
      </p>
      <FormField label="Activities performed" htmlFor="activities" required>
        <Textarea
          id="activities"
          value={draft.activities}
          onChange={(event) => onChange({ activities: event.target.value })}
          placeholder="What did you do during the visit?"
          required
        />
      </FormField>
      <FormField label="Outcome" htmlFor="outcome" required>
        <Textarea
          id="outcome"
          value={draft.outcome}
          onChange={(event) => onChange({ outcome: event.target.value })}
          placeholder="What changed or was agreed?"
          required
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Challenges" htmlFor="challenges" showOptional>
          <Textarea
            id="challenges"
            value={draft.challenges}
            onChange={(event) => onChange({ challenges: event.target.value })}
          />
        </FormField>
        <FormField label="Support needed" htmlFor="support" showOptional>
          <Textarea
            id="support"
            value={draft.supportNeeded}
            onChange={(event) => onChange({ supportNeeded: event.target.value })}
          />
        </FormField>
      </div>
      <PhotoEvidenceField
        photos={draft.photos}
        onChange={(photos) => onChange({ photos })}
      />
    </>
  );
}
