"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

const selectClass =
  "flex h-10 w-full max-w-md rounded-[var(--radius-md)] border border-border bg-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-600/30";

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
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState(
    new Date().toISOString().slice(0, 10),
  );

  const loadGaps = useCallback(async (sessionId?: string) => {
    const query = sessionId
      ? `?sessionId=${encodeURIComponent(sessionId)}`
      : "";
    const data = await apiRequest<GapsPayload>(
      `/training/attendance/gaps${query}`,
    );
    setGaps(data);
    if (data.session?.id) setSelectedSessionId(data.session.id);
  }, []);

  const loadSessions = useCallback(async () => {
    if (!canManage) return;
    const data = await apiRequest<SessionRow[]>("/training/sessions");
    setSessions(data);
    setSelectedSessionId((current) => current || data[0]?.id || "");
  }, [canManage]);

  useEffect(() => {
    void loadSessions().catch(() => undefined);
  }, [loadSessions]);

  useEffect(() => {
    if (!selectedSessionId && sessions.length === 0) {
      void loadGaps().catch(() => undefined);
      return;
    }
    if (!selectedSessionId) return;
    void loadGaps(selectedSessionId).catch(() => undefined);
  }, [loadGaps, selectedSessionId, sessions.length]);

  async function onCreateSession(event: React.FormEvent) {
    event.preventDefault();
    setCreating(true);
    try {
      const created = await apiRequest<SessionRow>("/training/sessions", {
        method: "POST",
        body: { title: newTitle, sessionDate: newDate },
      });
      toast.success("Session created");
      setNewTitle("");
      setCreateOpen(false);
      setSelectedSessionId(created.id);
      await loadSessions();
      await loadGaps(created.id);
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
    } finally {
      setCreating(false);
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
      await loadSessions();
      await loadGaps(selectedSessionId || undefined);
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
        description="Create a check-in link, then review attendance gaps for each session."
        actions={
          canManage ? (
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              Create training link
            </Button>
          ) : undefined
        }
      />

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
                <button
                  type="button"
                  className="text-left"
                  onClick={() => setSelectedSessionId(row.id)}
                >
                  <p
                    className={`text-sm font-medium ${
                      selectedSessionId === row.id ? "text-primary-700" : ""
                    }`}
                  >
                    {row.title ?? "Untitled"} · {row.sessionDate}
                  </p>
                  <p className="text-xs text-foreground-muted">
                    {row.attendanceCount} checked in ·{" "}
                    {row.attendanceOpen ? "Link open" : "Link closed"}
                    {selectedSessionId === row.id ? " · viewing gaps" : ""}
                  </p>
                </button>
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
        <CardHeader className="space-y-3">
          <CardTitle className="text-base">Attendance gaps</CardTitle>
          {sessions.length > 0 ? (
            <div className="space-y-1.5">
              <Label htmlFor="gaps-session">Session</Label>
              <select
                id="gaps-session"
                className={selectClass}
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
              >
                {sessions.map((row) => (
                  <option key={row.id} value={row.id}>
                    {(row.title ?? "Untitled") + " · " + row.sessionDate}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {gaps?.session ? (
            <p className="text-xs text-foreground-muted">
              Showing gaps for {gaps.session.title ?? "session"} (
              {gaps.session.sessionDate})
            </p>
          ) : null}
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create training link</DialogTitle>
          </DialogHeader>
          <form className="space-y-3" onSubmit={(e) => void onCreateSession(e)}>
            <div className="space-y-1.5">
              <Label htmlFor="new-session-title">Title</Label>
              <Input
                id="new-session-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-session-date">Session date</Label>
              <Input
                id="new-session-date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? "Creating…" : "Create & copy link"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
