"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  createAgentPortalAccount,
  type AgentDetail,
} from "@/lib/api/agents";
import { canManageUsers } from "@/lib/api/users";
import type { SessionUser } from "@/types";

/** One-click portal account for certified agents (Admin / Ops). */
export function AgentPortalAccountAction({
  detail,
  viewer,
  onCreated,
}: {
  detail: AgentDetail;
  viewer?: SessionUser | null;
  onCreated?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!canManageUsers(viewer)) return null;

  const { agent, portalAccount } = detail;
  if (portalAccount) {
    return (
      <p className="text-sm text-foreground-secondary">
        Portal account:{" "}
        <span className="font-medium text-foreground">{portalAccount.email}</span>{" "}
        ({portalAccount.status})
      </p>
    );
  }

  if (agent.status !== "Certified") {
    return (
      <p className="text-sm text-foreground-muted">
        Certify this agent before creating a portal login for visit confirmation
        and training attendance.
      </p>
    );
  }

  if (!agent.email) {
    return (
      <p className="text-sm text-amber-800 dark:text-amber-200">
        Add an email on the agent record, then create their portal account.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() => {
          void (async () => {
            setBusy(true);
            const result = await createAgentPortalAccount(agent.id);
            setBusy(false);
            if (!result.ok) {
              toast.error("Could not create portal account", {
                description: result.error,
              });
              return;
            }
            const invite = result.data.invite;
            toast.success(
              invite === "sent"
                ? "Portal account created — invite email sent"
                : invite === "not_configured"
                  ? "Portal account created — email provider not configured"
                  : "Portal account created",
            );
            onCreated?.();
          })();
        }}
      >
        {busy ? "Creating…" : "Create portal account"}
      </Button>
      <p className="text-xs text-foreground-secondary">
        Emails {agent.email} a set-password link for the agent portal.
      </p>
    </div>
  );
}
