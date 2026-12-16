"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";
import { apiRequest } from "@/lib/http/client";

interface GapsPayload {
  session: {
    id: string;
    title: string | null;
    sessionDate: string;
    attendanceToken?: string | null;
    attendanceOpen?: boolean;
  } | null;
  attended: Array<{ id: string; name: string; code: string; email?: string | null }>;
  missing: Array<{ id: string; name: string; code: string; email?: string | null }>;
}

interface SessionRow {
  id: string;
  title: string | null;
  sessionDate: string;
  attendanceToken: string | null;
  attendanceOpen: boolean;
  attendanceCount: number;
}

function attendanceUrl(token: string) {
  if (typeof window === "undefined") return `/training/attend/${token}`;
  return `${window.location.origin}/training/attend/${token}`;
}

export default function TrainingPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const canManage =
    user?.role === "ADMIN" || user?.role === "TERRITORY_COORDINATOR";

  const [title, setTitle] = useState("");
  const [sessionDate, setSessionDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [emailsText, setEmailsText] = useState("");
  const [gaps, setGaps] = useState<GapsPayload | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState(
    new Date().toISOString().slice(0, 10),
  );

  const loadGaps = useCallback(async () => {
    const data = await apiRequest<GapsPayload>("/training/attendance/gaps");
    setGaps(data);
  }, []);

  const loadSessions = useCallback(async () => {
    if (!canManage) return;
    const data = await apiRequest<SessionRow[]>("/training/sessions");
    setSessions(data);
  }, [canManage]);

  useEffect(() => {
    void loadGaps().catch(() => undefined);
    void loadSessions().catch(() => undefined);
  }, [loadGaps, loadSessions]);

  async function onCreateSession(event: React.FormEvent) {
    event.preventDefault();
    try {
      const created = await apiRequest<SessionRow>("/training/sessions", {
        method: "POST",
        body: { title: newTitle, sessionDate: newDate },
      });
      toast.success("Session created — copy the attendance link below");
      setNewTitle("");
      await loadSessions();
      await loadGaps();
      if (created.attendanceToken) {
        await navigator.clipboard.writeText(
          attendanceUrl(created.attendanceToken),
        );
        toast.success("Attendance link copied");
      }
    } catch (error) {
      toast.error("Could not create session", {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  }

  async function onUpload(event: React.FormEvent) {
    event.preventDefault();
    const emails = emailsText
      .split(/[\n,;]+/)
      .map((e) => e.trim())
      .filter(Boolean);
    try {
      const result = await apiRequest<{
        matchedAgents: number;
        unmatchedEmails: string[];
      }>("/training/attendance/upload", {
        method: "POST",
        body: { title: title || undefined, sessionDate, emails },
      });
      toast.success(
        `Uploaded — matched ${result.matchedAgents}, unmatched ${result.unmatchedEmails.length}`,
      );
      await loadGaps();
      await loadSessions();
    } catch (error) {
      toast.error("Upload failed", {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Training attendance"
        description="Create a session, share the check-in link with agents, or upload Google Form emails."
      />

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">New session + attendance link</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={(e) => void onCreateSession(e)}>
              <div className="space-y-1.5">
                <Label>Title</Label>
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Session date</Label>
                <Input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  required
                />
              </div>
              <Button type="submit">Create & copy link</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {canManage && sessions.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent sessions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {sessions.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 last:border-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-medium">
                    {row.title ?? "Untitled"} · {row.sessionDate}
                  </p>
                  <p className="text-xs text-foreground-muted">
                    {row.attendanceCount} checked in ·{" "}
                    {row.attendanceOpen ? "Link open" : "Link closed"}
                  </p>
                </div>
                {row.attendanceToken ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        attendanceUrl(row.attendanceToken!),
                      );
                      toast.success("Link copied");
                    }}
                  >
                    Copy check-in link
                  </Button>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {isAdmin ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upload attendance emails</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={(e) => void onUpload(e)}>
              <div className="space-y-1.5">
                <Label>Session title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Session date</Label>
                <Input
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Emails (one per line)</Label>
                <Textarea
                  rows={6}
                  value={emailsText}
                  onChange={(e) => setEmailsText(e.target.value)}
                  required
                />
              </div>
              <Button type="submit">Upload</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {gaps?.session
              ? `Gaps · ${gaps.session.title ?? "Latest session"} (${gaps.session.sessionDate})`
              : "Attendance gaps"}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-foreground-muted">
              Attended ({gaps?.attended.length ?? 0})
            </p>
            <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
              {(gaps?.attended ?? []).map((a) => (
                <li key={a.id}>
                  {a.name} · {a.code}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-foreground-muted">
              Missing ({gaps?.missing.length ?? 0})
            </p>
            <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
              {(gaps?.missing ?? []).map((a) => (
                <li key={a.id}>
                  {a.name} · {a.code}
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
