"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { OptionSelect } from "@/components/shared/option-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CoordinatorField,
  useCoordinatorChoice,
} from "@/features/coap/coordinator-field";
import { FormShell } from "@/features/coap/form-shell";
import { GeoFields, type GeoValue } from "@/features/coap/geo-fields";
import { ReadOnlyNotice, RecordGate } from "@/features/coap/record-states";
import { ServiceSelect } from "@/features/coap/service-select";
import { useCoapOptions } from "@/features/coap/use-coap-options";
import { useAuth } from "@/lib/auth/auth-context";
import {
  canManageLeads,
  getLeadById,
  updateLead,
  type LeadListItem,
} from "@/lib/api";
import {
  LEAD_ENTITY_LABELS,
  LEAD_STATUS_LABELS,
  labelsToOptions,
} from "@/lib/coap/catalog";
import { useUserData } from "@/lib/hooks/use-user-data";
import type { LeadEntityType, LeadStatus, ServiceLine } from "@/types";

const ENTITY_OPTIONS = labelsToOptions(LEAD_ENTITY_LABELS);
const STATUS_OPTIONS = labelsToOptions(LEAD_STATUS_LABELS);

function LeadEditForm({ lead }: { lead: LeadListItem }) {
  const router = useRouter();
  const options = useCoapOptions();
  const coordinator = useCoordinatorChoice(
    options.data?.coordinators,
    lead.tcUserId,
  );

  const [name, setName] = useState(lead.name);
  const [phone, setPhone] = useState(lead.phone);
  const [entityType, setEntityType] = useState<LeadEntityType>(lead.entityType);
  const [serviceLine, setServiceLine] = useState<ServiceLine>(lead.serviceLine);
  const [status, setStatus] = useState<LeadStatus>(lead.status);
  const [geo, setGeo] = useState<GeoValue>(lead.geo);
  const [interestSummary, setInterestSummary] = useState(
    lead.interestSummary ?? "",
  );
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (coordinator.required && !coordinator.tcUserId) {
      toast.error("Select the coordinator who owns this lead");
      return;
    }

    setSaving(true);
    const result = await updateLead(lead.id, {
      name: name.trim(),
      phone: phone.trim(),
      entityType,
      serviceLine,
      status,
      geo,
      interestSummary: interestSummary.trim(),
      notes: notes.trim(),
      tcUserId: coordinator.tcUserId,
    });
    setSaving(false);

    if (!result.ok) {
      toast.error("Could not update lead", { description: result.error });
      return;
    }
    toast.success("Lead updated");
    router.push(`/leads/${lead.id}`);
  }

  return (
    <FormShell
      title={`Edit ${lead.name}`}
      description="Update status, contact details, interest, and notes for this lead."
      cardTitle="Lead details"
      backHref={`/leads/${lead.id}`}
      submitLabel="Save changes"
      saving={saving}
      onSubmit={onSubmit}
    >
      <FormField label="Name" htmlFor="name" className="md:col-span-2">
        <Input
          id="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </FormField>
      <FormField label="Phone" htmlFor="phone">
        <Input
          id="phone"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          required
        />
      </FormField>
      <FormField label="Entity type">
        <OptionSelect
          value={entityType}
          onChange={(value) => setEntityType(value as LeadEntityType)}
          options={ENTITY_OPTIONS}
        />
      </FormField>
      <FormField label="Service line">
        <ServiceSelect
          value={serviceLine}
          onChange={(value) => value !== "all" && setServiceLine(value)}
        />
      </FormField>
      <FormField label="Status">
        <OptionSelect
          value={status}
          onChange={(value) => setStatus(value as LeadStatus)}
          options={STATUS_OPTIONS}
        />
      </FormField>
      <GeoFields value={geo} onChange={setGeo} options={options.data} />
      <CoordinatorField
        choice={coordinator}
        coordinators={options.data?.coordinators ?? []}
      />
      <FormField
        label="Interest summary"
        htmlFor="interest"
        className="md:col-span-2"
      >
        <Input
          id="interest"
          value={interestSummary}
          onChange={(event) => setInterestSummary(event.target.value)}
          placeholder="What do they need?"
        />
      </FormField>
      <FormField label="Notes" htmlFor="notes" className="md:col-span-2">
        <Textarea
          id="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
        />
      </FormField>
    </FormShell>
  );
}

export default function EditLeadPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const state = useUserData(() => getLeadById(id), `lead-edit:${id}`);

  if (!canManageLeads(user)) {
    return <ReadOnlyNotice title="Edit lead" backHref={`/leads/${id}`} />;
  }

  return (
    <RecordGate
      state={state}
      notFoundTitle="Lead not found"
      backHref="/leads"
    >
      {(lead) => <LeadEditForm lead={lead} />}
    </RecordGate>
  );
}
