"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  canManageStaffFeedback,
  createStaffFeedback,
  listStaffFeedback,
  staffFeedbackCategoryLabel,
  staffFeedbackStatusLabel,
  updateStaffFeedbackStatus,
  type StaffFeedbackCategory,
  type StaffFeedbackItem,
  type StaffFeedbackStatus,
} from "@/lib/api/staff-feedback";
import { useAuth } from "@/lib/auth/auth-context";

const selectClass =
  "h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary-600";

function statusTone(
  status: StaffFeedbackStatus,
): "success" | "warning" | "info" | "neutral" {
  switch (status) {
    case "closed":
      return "success";
    case "acknowledged":
      return "info";
    default:
      return "warning";
  }
}

export default function AppFeedbackPage() {
  const { user } = useAuth();
  const isInbox = canManageStaffFeedback(user);
  const [items, setItems] = useState<StaffFeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StaffFeedbackStatus | "">("");
  const [category, setCategory] = useState<StaffFeedbackCategory>("suggestion");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listStaffFeedback({
        page: 1,
        pageSize: 30,
        status: statusFilter || undefined,
        mine: isInbox ? undefined : true,
      });
      setItems(page.data);
    } catch (err) {
      toast.error("Could not load feedback", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [isInbox, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await createStaffFeedback({ category, subject, body });
    setSaving(false);
    if (!result.ok) {
      toast.error("Could not send feedback", { description: result.error });
      return;
    }
    toast.success("Feedback sent — thank you");
    setSubject("");
    setBody("");
    setCategory("suggestion");
    void load();
  }

  async function onStatusChange(id: string, status: StaffFeedbackStatus) {
    const result = await updateStaffFeedbackStatus(id, status);
    if (!result.ok) {
      toast.error("Could not update status", { description: result.error });
      return;
    }
    toast.success(`Marked ${staffFeedbackStatusLabel(status).toLowerCase()}`);
    void load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isInbox ? "App feedback inbox" : "App feedback"}
        description={
          isInbox
            ? "Review product issues and suggestions from staff across SAMU."
            : "Tell Admin about bugs, rough edges, or ideas to improve SAMU."
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Send feedback</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void onSubmit(e)}>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">Category</span>
              <select
                className={selectClass}
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as StaffFeedbackCategory)
                }
              >
                <option value="issue">Issue</option>
                <option value="suggestion">Suggestion</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm sm:col-span-2">
              <span className="font-medium">Subject</span>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Short summary"
                required
                minLength={3}
                maxLength={160}
              />
            </label>
            <label className="space-y-1.5 text-sm sm:col-span-2">
              <span className="font-medium">Details</span>
              <textarea
                className="min-h-28 w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="What happened, where, and what you expected?"
                required
                minLength={10}
                maxLength={4000}
              />
            </label>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Sending…" : "Send feedback"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">
            {isInbox ? "Inbox" : "Your submissions"}
          </CardTitle>
          {isInbox ? (
            <select
              className={`${selectClass} w-auto`}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as StaffFeedbackStatus | "")
              }
            >
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="closed">Closed</option>
            </select>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <>
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No feedback yet.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="space-y-2 rounded-md border border-border p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{item.subject}</p>
                    <p className="text-xs text-muted-foreground">
                      {staffFeedbackCategoryLabel(item.category)}
                      {isInbox
                        ? ` · ${item.author.name} (${item.author.role})`
                        : ""}
                      {" · "}
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge
                    label={staffFeedbackStatusLabel(item.status)}
                    tone={statusTone(item.status)}
                  />
                </div>
                <p className="whitespace-pre-wrap text-sm text-foreground-muted">
                  {item.body}
                </p>
                {isInbox ? (
                  <div className="flex flex-wrap gap-2">
                    {item.status !== "acknowledged" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void onStatusChange(item.id, "acknowledged")
                        }
                      >
                        Acknowledge
                      </Button>
                    ) : null}
                    {item.status !== "closed" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => void onStatusChange(item.id, "closed")}
                      >
                        Close
                      </Button>
                    ) : null}
                    {item.status !== "open" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void onStatusChange(item.id, "open")}
                      >
                        Reopen
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
