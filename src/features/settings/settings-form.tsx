"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  KPI_LABELS,
  updateSettings,
  type SystemSettingsView,
} from "@/lib/api";
import {
  SETTINGS_SECTIONS,
  draftToPatch,
  isBroadcastEmail,
  normalizeBroadcastEmail,
  toDraft,
  type NumericSettingKey,
  type SettingsDraft,
} from "./fields";

interface SettingsFormProps {
  settings: SystemSettingsView;
  /** Admin can edit; Ops sees the same screen read-only. */
  editable: boolean;
  /** Refetch after a successful save (the form remounts with stored values). */
  onSaved: () => void;
}

/** System settings: thresholds, KPI targets and SMS templates. */
export function SettingsForm({ settings, editable, onSaved }: SettingsFormProps) {
  // Seeded from the server; the page remounts this form after every reload.
  const [draft, setDraft] = useState<SettingsDraft>(() => toDraft(settings));
  const [saving, setSaving] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);

  function setNumber(key: NumericSettingKey, value: string) {
    setDraft((current) => ({
      ...current,
      numbers: { ...current.numbers, [key]: value },
    }));
  }

  function addBroadcastEmail() {
    const email = normalizeBroadcastEmail(emailInput);
    if (!email) {
      setEmailError("Enter an email address.");
      return;
    }
    if (!isBroadcastEmail(email)) {
      setEmailError("Enter a valid email address.");
      return;
    }
    if (draft.broadcastNotifyEmails.includes(email)) {
      setEmailError("That address is already on the list.");
      return;
    }
    if (draft.broadcastNotifyEmails.length >= 20) {
      setEmailError("You can add at most 20 alert emails.");
      return;
    }
    setDraft((current) => ({
      ...current,
      broadcastNotifyEmails: [...current.broadcastNotifyEmails, email],
    }));
    setEmailInput("");
    setEmailError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = draftToPatch(draft);
    if (!parsed.ok) {
      toast.error("Check the highlighted values", { description: parsed.error });
      return;
    }

    setSaving(true);
    const result = await updateSettings(parsed.patch);
    setSaving(false);

    if (!result.ok) {
      toast.error("Could not save settings", { description: result.error });
      return;
    }
    toast.success("Settings saved", {
      description: "The change was recorded in the audit log.",
    });
    onSaved();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PageHeader
        title="Settings"
        description={
          editable
            ? "System thresholds, KPI targets, SMS templates, and broadcast alerts."
            : "Read-only view — only an Admin can change settings."
        }
        actions={
          editable ? (
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save changes"}
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {SETTINGS_SECTIONS.map((section) => (
          <Card key={section.title}>
            <CardHeader>
              <CardTitle>{section.title}</CardTitle>
              <p className="text-sm text-foreground-secondary">
                {section.description}
              </p>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {section.fields.map((field) => (
                <FormField
                  key={field.key}
                  label={field.label}
                  htmlFor={field.key}
                >
                  <Input
                    id={field.key}
                    type="number"
                    min={field.min}
                    max={field.max}
                    step={1}
                    disabled={!editable}
                    value={draft.numbers[field.key]}
                    onChange={(event) => setNumber(field.key, event.target.value)}
                  />
                  <p className="text-xs text-foreground-secondary">
                    {field.hint}
                  </p>
                </FormField>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Monthly KPI targets</CardTitle>
          <p className="text-sm text-foreground-secondary">
            Used to mark each report KPI as met or below target.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Object.keys(draft.kpiTargets).map((key) => (
            <FormField
              key={key}
              label={KPI_LABELS[key] ?? key}
              htmlFor={`kpi-${key}`}
            >
              <Input
                id={`kpi-${key}`}
                type="number"
                min={0}
                disabled={!editable}
                value={draft.kpiTargets[key]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    kpiTargets: {
                      ...current.kpiTargets,
                      [key]: event.target.value,
                    },
                  }))
                }
              />
            </FormField>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Broadcast alerts</CardTitle>
          <p className="text-sm text-foreground-secondary">
            Active admins always get an in-app notification when a broadcast is
            queued, completed, or fails. Extra emails receive one message after
            the campaign finishes or fails, with one real delivered example and
            the list of people who received it.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-start gap-3 text-sm">
            <Checkbox
              checked={draft.broadcastEmailAdminAccounts}
              disabled={!editable}
              onCheckedChange={(checked) =>
                setDraft((current) => ({
                  ...current,
                  broadcastEmailAdminAccounts: checked === true,
                }))
              }
              className="mt-0.5"
            />
            <span>
              <span className="block font-medium">
                Also email active admin accounts
              </span>
              <span className="mt-0.5 block text-xs text-foreground-secondary">
                Sends the finished-campaign email to every active Admin login
                email.
              </span>
            </span>
          </label>

          <FormField
            label="Additional alert emails"
            htmlFor="broadcast-alert-email"
            error={emailError}
            hint="Press Enter or Add. Up to 20 addresses."
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="broadcast-alert-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                disabled={!editable}
                value={emailInput}
                placeholder="alerts@solektra.rw"
                onChange={(event) => {
                  setEmailInput(event.target.value);
                  if (emailError) setEmailError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addBroadcastEmail();
                  }
                }}
              />
              <Button
                type="button"
                variant="secondary"
                disabled={!editable}
                onClick={() => addBroadcastEmail()}
              >
                Add
              </Button>
            </div>
          </FormField>

          {draft.broadcastNotifyEmails.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-3 py-4 text-sm text-foreground-secondary">
              No extra alert emails yet. In-app admin notifications still fire.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {draft.broadcastNotifyEmails.map((email) => (
                <li
                  key={email}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-2.5 py-1.5 text-sm"
                >
                  <span className="min-w-0 truncate">{email}</span>
                  {editable ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          broadcastNotifyEmails:
                            current.broadcastNotifyEmails.filter(
                              (item) => item !== email,
                            ),
                        }))
                      }
                    >
                      Remove
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>SMS templates</CardTitle>
          <p className="text-sm text-foreground-secondary">
            Messages sent from the messaging centre (max 500 characters).
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {Object.keys(draft.smsTemplates).map((id) => (
            <FormField key={id} label={id} htmlFor={`sms-${id}`}>
              <Textarea
                id={`sms-${id}`}
                rows={3}
                maxLength={500}
                disabled={!editable}
                value={draft.smsTemplates[id]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    smsTemplates: {
                      ...current.smsTemplates,
                      [id]: event.target.value,
                    },
                  }))
                }
              />
            </FormField>
          ))}
        </CardContent>
      </Card>

      {settings.updatedAt ? (
        <p className="text-xs text-foreground-secondary">
          Last updated {new Date(settings.updatedAt).toLocaleString()}
        </p>
      ) : null}
    </form>
  );
}
