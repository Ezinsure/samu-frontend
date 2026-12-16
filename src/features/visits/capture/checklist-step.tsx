import { Checkbox } from "@/components/ui/checkbox";
import { BRANDING_CHECKLIST_ITEMS } from "@/lib/visits/checklist";
import type { VisitBrandingChecklist } from "@/types";

interface ChecklistStepProps {
  branding: VisitBrandingChecklist;
  onChange: (next: VisitBrandingChecklist) => void;
}

/** Step 3: interim branding checklist (jacket / badge / tariff). */
export function ChecklistStep({ branding, onChange }: ChecklistStepProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-foreground-secondary">
        Confirm which branding items the agent has visible during this visit.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {BRANDING_CHECKLIST_ITEMS.map((item) => (
          <label
            key={item.key}
            className="flex cursor-pointer items-center gap-3 rounded-[var(--radius-md)] border border-border px-3 py-2.5"
          >
            <Checkbox
              checked={branding[item.key]}
              onCheckedChange={(value) =>
                onChange({ ...branding, [item.key]: value === true })
              }
            />
            <span className="text-sm">{item.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
