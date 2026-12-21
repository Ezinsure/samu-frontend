import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AgentDetail } from "@/lib/api";

/** Label/value pair used across the overview cards. */
function Field({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-xs text-foreground-secondary">{label}</p>
      <p className="text-sm font-medium">{value ?? "—"}</p>
    </div>
  );
}

function yn(value?: boolean) {
  if (value == null) return "—";
  return value ? "Yes" : "No";
}

/** Contact, identity, geography, registration, and assignment for one agent. */
export function AgentOverviewTab({
  detail,
  hideGps = false,
  hideClients = false,
}: {
  detail: AgentDetail;
  /** Irembo partners never see the registered GPS point. */
  hideGps?: boolean;
  /** Irembo partners do not see client registration counts. */
  hideClients?: boolean;
}) {
  const { agent, tcName } = detail;
  const flags =
    [
      agent.recruitedThisMonth ? "New this month" : null,
      agent.reactivatedThisMonth ? "Reactivated" : null,
    ]
      .filter(Boolean)
      .join(" · ") || "—";

  const nidDisplay = agent.nidNumber ?? agent.nidMasked;
  const nidNeedsReentry =
    agent.nidFullAvailable === false && Boolean(agent.nidMasked);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Contact & identity</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone" value={agent.phone} />
          <Field label="Email" value={agent.email ?? "—"} />
          <Field
            label="National ID"
            value={<span className="tabular-nums">{nidDisplay ?? "—"}</span>}
          />
          {nidNeedsReentry ? (
            <div className="sm:col-span-2 rounded-[var(--radius-md)] border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
              Only a masked NID is on file for this agent. The full number was
              never stored encrypted, so it cannot be recovered. Edit the agent
              and re-enter the 16-digit NID to store it securely.
            </div>
          ) : null}
          <Field label="NID verified" value={yn(agent.nidVerified)} />
          <Field label="Age" value={agent.age ?? "—"} />
          <Field label="Gender" value={agent.gender ?? "—"} />
          <Field label="Education" value={agent.education ?? "—"} />
          <Field label="TIN" value={agent.tin ?? "—"} />
          {!hideClients ? (
            <Field
              label="Clients registered"
              value={
                <span className="tabular-nums">{agent.clientsRegistered}</span>
              }
            />
          ) : null}
          <Field
            label="Form submitted"
            value={new Date(agent.createdAt).toLocaleString()}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Business & emergency</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Field label="Business type" value={agent.businessType ?? "—"} />
          <Field label="Venue / building" value={agent.venue ?? agent.building ?? "—"} />
          <Field label="Office type" value={agent.officeType ?? "—"} />
          <Field label="Building" value={agent.building ?? "—"} />
          <Field
            label="Next of kin / emergency contact"
            value={agent.emergencyContactName ?? "—"}
          />
          <Field
            label="Emergency phone"
            value={agent.emergencyContactPhone ?? "—"}
          />
          <Field
            label="Criminal record bill ID"
            value={agent.criminalRecordBillId ?? "—"}
          />
          <Field label="Has printer/scanner" value={yn(agent.hasPrinterScanner)} />
          <Field label="Has computer" value={yn(agent.hasComputer)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Geography & assignment</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Field label="Province" value={agent.geo.province} />
          <Field label="District" value={agent.geo.district} />
          <Field
            label="Sector / Cell"
            value={`${agent.geo.sector} · ${agent.geo.cell}`}
          />
          <Field label="Village" value={agent.geo.village ?? "—"} />
          <Field label="Assigned TC" value={tcName} />
          <Field
            label="Recruited by"
            value={agent.recruitedByName ?? "—"}
          />
          {hideGps ? null : (
            <Field
              className="sm:col-span-2"
              label="Registered GPS"
              value={
                <span className="tabular-nums">
                  {agent.registeredLocation.lat.toFixed(5)},{" "}
                  {agent.registeredLocation.lng.toFixed(5)}
                </span>
              }
            />
          )}
          <Field
            label="Last visit"
            value={
              agent.lastVisitAt
                ? new Date(agent.lastVisitAt).toLocaleString()
                : "Never"
            }
          />
          <Field
            label="Irembo account created"
            value={
              agent.iremboAccountCreatedAt
                ? new Date(agent.iremboAccountCreatedAt).toLocaleString()
                : "—"
            }
          />
          <Field label="Exam score" value={agent.examScore ?? "—"} />
          <Field label="Flags" value={flags} />
        </CardContent>
      </Card>
    </>
  );
}
