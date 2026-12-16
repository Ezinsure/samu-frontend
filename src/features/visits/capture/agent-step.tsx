import { FormField } from "@/components/shared/form-field";
import { OptionSelect } from "@/components/shared/option-select";
import type { AgentRow } from "@/lib/api";
import { SERVICE_LINES } from "@/lib/coap/catalog";
import type { ServiceLine } from "@/types";
import type { DraftChange, VisitDraft } from "./types";

interface AgentStepProps {
  draft: VisitDraft;
  onChange: DraftChange;
  agents: AgentRow[];
  selectedAgent: AgentRow | null;
  startedAt: string;
}

const SERVICE_OPTIONS = SERVICE_LINES.map((line) => ({
  value: line.id,
  label: line.shortLabel,
}));

/** Step 1: which agent and which COAP service line was covered. */
export function AgentStep({
  draft,
  onChange,
  agents,
  selectedAgent,
  startedAt,
}: AgentStepProps) {
  return (
    <>
      <FormField label="Agent" htmlFor="agent">
        <OptionSelect
          id="agent"
          value={draft.agentId}
          onChange={(agentId) => onChange({ agentId })}
          placeholder="Select agent to visit"
          options={agents.map((agent) => ({
            value: agent.id,
            label: `${agent.name} · ${agent.code} · ${agent.geo.district}`,
          }))}
        />
      </FormField>

      <FormField label="COAP service covered" htmlFor="service-line">
        <OptionSelect
          id="service-line"
          value={draft.serviceLine}
          onChange={(serviceLine) =>
            onChange({ serviceLine: serviceLine as ServiceLine })
          }
          options={SERVICE_OPTIONS}
        />
      </FormField>

      {selectedAgent ? (
        <div className="rounded-[var(--radius-md)] border border-border bg-background p-3 text-sm">
          <p className="font-medium">{selectedAgent.name}</p>
          <p className="text-foreground-secondary">
            {selectedAgent.geo.province} · {selectedAgent.geo.district} ·{" "}
            {selectedAgent.geo.sector}
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            Registered GPS: {selectedAgent.registeredLocation.lat},{" "}
            {selectedAgent.registeredLocation.lng}
          </p>
        </div>
      ) : null}

      <p className="text-xs text-foreground-secondary">
        Visit start captured at {new Date(startedAt).toLocaleString()}{" "}
        (system-generated).
      </p>
    </>
  );
}
