"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";
import {
  canCaptureVisits,
  createVisit,
  getAgents,
  getVisitFilterOptions,
} from "@/lib/api";
import {
  getPublishedFormTemplate,
  type FormTab,
  type FormTemplate,
} from "@/lib/api/form-templates";
import { serviceLineLabel } from "@/lib/coap/catalog";
import { useUserData } from "@/lib/hooks/use-user-data";
import { BRANDING_CHECKLIST_ITEMS } from "@/lib/visits/checklist";
import { distanceMeters, evaluateGpsValidation } from "@/lib/visits/gps";
import { cn } from "@/lib/utils";
import { AgentStep } from "./capture/agent-step";
import { ChecklistStep } from "./capture/checklist-step";
import { EvidenceStep } from "./capture/evidence-step";
import {
  FormTabStep,
  tabAnswersComplete,
} from "./capture/form-tab-step";
import { GpsStep } from "./capture/gps-step";
import { ReviewStep } from "./capture/review-step";
import {
  BRANDING_STEP_LABEL,
  CAPTURE_PREFIX,
  CAPTURE_SUFFIX,
  INITIAL_VISIT_DRAFT,
  type FormAnswerValue,
  type VisitDraft,
} from "./capture/types";
import { useGpsCapture } from "./capture/use-gps-capture";

/** Idempotency key so a double tap / retry cannot create duplicate visits. */
function newIdempotencyKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function sortedTabs(template: FormTemplate | null): FormTab[] {
  const tabs = template?.publishedVersion?.tabs;
  if (!tabs?.length) return [];
  return [...tabs].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function VisitCaptureWizard() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const canCapture = canCaptureVisits(user);
  const preselectedAgentId = searchParams.get("agentId")?.trim() ?? "";

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<VisitDraft>(() => ({
    ...INITIAL_VISIT_DRAFT,
    branding: { ...INITIAL_VISIT_DRAFT.branding },
    formAnswers: {},
    agentId: preselectedAgentId,
  }));
  const [startedAt] = useState(() => new Date().toISOString());
  const [idempotencyKey] = useState(newIdempotencyKey);
  const [submitting, setSubmitting] = useState(false);
  const [visitForm, setVisitForm] = useState<FormTemplate | null>(null);
  const [formLoading, setFormLoading] = useState(true);
  const gps = useGpsCapture();

  const agents = useUserData(
    () => getAgents({ page: 1, pageSize: 100 }),
    "visit-capture-agents",
  );
  const options = useUserData(() => getVisitFilterOptions(), "visit-options");
  const threshold = options.data?.gpsThresholdMeters ?? 10;

  useEffect(() => {
    let cancelled = false;
    setFormLoading(true);
    void getPublishedFormTemplate("visit")
      .then((data) => {
        if (!cancelled) setVisitForm(data);
      })
      .catch(() => {
        if (!cancelled) setVisitForm(null);
      })
      .finally(() => {
        if (!cancelled) setFormLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const formTabs = useMemo(() => sortedTabs(visitForm), [visitForm]);
  const usePublishedForm = formTabs.length > 0;
  const formVersionId = visitForm?.publishedVersion?.id;

  const stepLabels = useMemo(() => {
    if (usePublishedForm) {
      return [
        ...CAPTURE_PREFIX,
        ...formTabs.map((tab) => tab.title),
        ...CAPTURE_SUFFIX,
      ];
    }
    return [...CAPTURE_PREFIX, BRANDING_STEP_LABEL, ...CAPTURE_SUFFIX];
  }, [usePublishedForm, formTabs]);

  const selectedAgent =
    agents.data?.data.find((agent) => agent.id === draft.agentId) ?? null;

  const distance = useMemo(
    () =>
      selectedAgent && gps.location
        ? distanceMeters(gps.location, selectedAgent.registeredLocation)
        : null,
    [selectedAgent, gps.location],
  );
  const gpsValidation =
    distance != null ? evaluateGpsValidation(distance, threshold).validation : null;

  function change(patch: Partial<VisitDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function setFormAnswer(questionId: string, value: FormAnswerValue) {
    setDraft((current) => ({
      ...current,
      formAnswers: { ...current.formAnswers, [questionId]: value },
    }));
  }

  const prefixCount = CAPTURE_PREFIX.length;
  const middleCount = usePublishedForm ? formTabs.length : 1;
  const evidenceStepIndex = prefixCount + middleCount;
  const reviewStepIndex = evidenceStepIndex + 1;

  function canProceed() {
    if (step === 0) return Boolean(draft.agentId && draft.serviceLine);
    if (step === 1) return gps.location !== null && distance !== null;
    if (step >= prefixCount && step < evidenceStepIndex) {
      if (usePublishedForm) {
        const tab = formTabs[step - prefixCount];
        return tab ? tabAnswersComplete(tab, draft.formAnswers) : false;
      }
      return true;
    }
    if (step === evidenceStepIndex) {
      return Boolean(
        draft.activities.trim() && draft.outcome.trim() && draft.photos.length > 0,
      );
    }
    return true;
  }

  async function handleSubmit() {
    if (!selectedAgent || !gps.location) return;
    setSubmitting(true);

    const labels: Record<string, string> = {};
    if (usePublishedForm) {
      for (const tab of formTabs) {
        for (const q of tab.questions) labels[q.id] = q.label;
      }
    }
    const checklist =
      usePublishedForm && formVersionId
        ? {
            kind: "form" as const,
            templateVersionId: formVersionId,
            answers: draft.formAnswers,
            labels,
          }
        : draft.branding;

    const result = await createVisit(
      {
        agentId: selectedAgent.id,
        startedAt,
        endedAt: new Date().toISOString(),
        location: gps.location,
        activities: draft.activities.trim(),
        outcome: draft.outcome.trim(),
        challenges: draft.challenges.trim(),
        supportNeeded: draft.supportNeeded.trim(),
        checklist,
        photos: draft.photos.map((photo) => photo.upload),
        deviceInfo: navigator.userAgent.slice(0, 120),
        serviceLines: [draft.serviceLine],
      },
      idempotencyKey,
    );
    setSubmitting(false);

    if (!result.ok) {
      toast.error("Could not submit visit", { description: result.error });
      return;
    }
    toast.success("Visit submitted", {
      description:
        result.data.validation === "flagged"
          ? "GPS flagged for review. Confirmation email sent to the agent."
          : "GPS accepted. Confirmation email sent to the agent.",
    });
    router.push(`/visits/${result.data.id}`);
  }

  if (!canCapture) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Capture visit"
          description="Only territory coordinators and admins can capture field visits."
        />
        <Button asChild variant="secondary">
          <Link href="/visits">Back to visits</Link>
        </Button>
      </div>
    );
  }

  if (agents.error) {
    return (
      <ErrorState
        title="Could not load your agents"
        description={agents.error}
        onRetry={agents.reload}
      />
    );
  }

  const lastStep = stepLabels.length - 1;
  const brandingSummary = BRANDING_CHECKLIST_ITEMS.filter(
    (item) => draft.branding[item.key],
  )
    .map((item) => item.label)
    .join(", ");

  const formSummary = usePublishedForm
    ? formTabs
        .flatMap((tab) => tab.questions)
        .filter((q) => {
          const v = draft.formAnswers[q.id];
          return v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length);
        })
        .length + " answers"
    : brandingSummary || "None selected";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Capture visit"
        description={
          usePublishedForm
            ? "Agent, GPS, published visit questions, then photo evidence."
            : "Agent, GPS, branding checklist, then photo evidence. Publish a visit form in Irembo to replace branding."
        }
      />

      {formLoading ? (
        <p className="text-sm text-foreground-muted">Loading visit form…</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {stepLabels.map((label, index) => (
          <div
            key={`${label}-${index}`}
            className={cn(
              "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium",
              index === step
                ? "border-primary-600 bg-primary-50 text-primary-800 dark:bg-primary-900/40 dark:text-primary-100"
                : index < step
                  ? "border-success/40 bg-success/10 text-foreground"
                  : "border-border text-foreground-secondary",
            )}
          >
            <span className="tabular-nums">{index + 1}</span>
            {label}
          </div>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{stepLabels[step]}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {step === 0 ? (
            <AgentStep
              draft={draft}
              onChange={change}
              agents={agents.data?.data ?? []}
              selectedAgent={selectedAgent}
              startedAt={startedAt}
            />
          ) : null}
          {step === 1 ? (
            <GpsStep
              gps={gps}
              agent={selectedAgent}
              thresholdMeters={threshold}
              distance={distance}
              validation={gpsValidation}
            />
          ) : null}
          {step >= prefixCount && step < evidenceStepIndex ? (
            usePublishedForm ? (
              <FormTabStep
                tab={formTabs[step - prefixCount]!}
                answers={draft.formAnswers}
                onChange={setFormAnswer}
              />
            ) : (
              <ChecklistStep
                branding={draft.branding}
                onChange={(branding) => change({ branding })}
              />
            )
          ) : null}
          {step === evidenceStepIndex ? (
            <EvidenceStep draft={draft} onChange={change} />
          ) : null}
          {step === reviewStepIndex ? (
            <ReviewStep
              agentName={selectedAgent?.name ?? "—"}
              serviceLine={serviceLineLabel(draft.serviceLine)}
              brandingSummary={
                usePublishedForm
                  ? `${visitForm?.title ?? "Visit form"} · ${formSummary}`
                  : formSummary
              }
              distance={distance}
              validation={gpsValidation}
              photoCount={draft.photos.length}
              activities={draft.activities}
              outcome={draft.outcome}
              thresholdMeters={threshold}
            />
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="secondary"
          disabled={step === 0 || submitting}
          onClick={() => setStep((value) => Math.max(0, value - 1))}
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </Button>
        {step < lastStep ? (
          <Button
            type="button"
            disabled={!canProceed() || formLoading}
            onClick={() => setStep((value) => Math.min(lastStep, value + 1))}
          >
            Continue
            <ChevronRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            disabled={!canProceed() || submitting || formLoading}
            onClick={() => void handleSubmit()}
          >
            {submitting ? "Submitting…" : "Submit visit"}
          </Button>
        )}
      </div>
    </div>
  );
}
