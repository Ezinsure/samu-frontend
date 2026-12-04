"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { MessageCirclePlus } from "lucide-react";
import { toast } from "sonner";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterSelect, ALL_VALUE } from "@/components/shared/filter-select";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { roleLabelFor } from "@/lib/auth/session";
import { useAuth } from "@/lib/auth/auth-context";
import type { AppRole } from "@/types";

const PAGE_SIZE = 15;

const selectClass =
  "h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary-600";

const STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "acknowledged", label: "Acknowledged" },
  { value: "closed", label: "Closed" },
];

const CATEGORY_OPTIONS = [
  { value: "issue", label: "Issue" },
  { value: "suggestion", label: "Suggestion" },
  { value: "other", label: "Other" },
];

function statusTone(status: StaffFeedbackStatus): StatusTone {
  switch (status) {
    case "closed":
      return "success";
    case "acknowledged":
      return "info";
    default:
      return "warning";
  }
}

function authorRoleLabel(role: string) {
  return roleLabelFor(role as AppRole);
}

export default function AppFeedbackPage() {
  const { user } = useAuth();
  const isInbox = canManageStaffFeedback(user);

  const [items, setItems] = useState<StaffFeedbackItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState(ALL_VALUE);
  const [categoryFilter, setCategoryFilter] = useState(ALL_VALUE);

  const [composeOpen, setComposeOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [category, setCategory] = useState<StaffFeedbackCategory>("suggestion");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const [selected, setSelected] = useState<StaffFeedbackItem | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await listStaffFeedback({
        page,
        pageSize: PAGE_SIZE,
        status:
          statusFilter !== ALL_VALUE
            ? (statusFilter as StaffFeedbackStatus)
            : undefined,
        category:
          categoryFilter !== ALL_VALUE
            ? (categoryFilter as StaffFeedbackCategory)
            : undefined,
        mine: isInbox ? undefined : true,
      });
      setItems(result.data);
      setTotal(result.total);
    } catch (err) {
      toast.error("Could not load feedback", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [isInbox, page, statusFilter, categoryFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  function resetCompose() {
    setCategory("suggestion");
    setSubject("");
    setBody("");
  }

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
    resetCompose();
    setComposeOpen(false);
    if (page !== 1) setPage(1);
    else void load();
  }

  async function onStatusChange(id: string, status: StaffFeedbackStatus) {
    setUpdatingStatus(true);
    const result = await updateStaffFeedbackStatus(id, status);
    setUpdatingStatus(false);
    if (!result.ok) {
      toast.error("Could not update status", { description: result.error });
      return;
    }
    toast.success(`Marked ${staffFeedbackStatusLabel(status).toLowerCase()}`);
    setSelected((prev) =>
      prev && prev.id === id ? { ...prev, status } : prev,
    );
    void load();
  }

  const columns = useMemo((): DataTableColumn<StaffFeedbackItem>[] => {
    const base: DataTableColumn<StaffFeedbackItem>[] = [
      {
        id: "subject",
        header: "Subject",
        cell: (row) => (
          <button
            type="button"
            className="min-w-0 text-left"
            onClick={() => setSelected(row)}
          >
            <p className="font-medium text-foreground hover:underline">
              {row.subject}
            </p>
            <p className="line-clamp-1 text-xs text-foreground-muted">
              {row.body}
            </p>
          </button>
        ),
      },
      {
        id: "category",
        header: "Category",
        cell: (row) => staffFeedbackCategoryLabel(row.category),
      },
    ];

    if (isInbox) {
      base.push({
        id: "author",
        header: "From",
        cell: (row) => (
          <div className="min-w-0">
            <p className="font-medium">{row.author.name}</p>
            <p className="truncate text-xs text-foreground-muted">
              {authorRoleLabel(row.author.role)}
            </p>
          </div>
        ),
      });
    }

    base.push(
      {
        id: "status",
        header: "Status",
        cell: (row) => (
          <StatusBadge
            label={staffFeedbackStatusLabel(row.status)}
            tone={statusTone(row.status)}
          />
        ),
      },
      {
        id: "created",
        header: "Submitted",
        cell: (row) => (
          <span
            className="text-sm text-foreground-muted"
            title={format(new Date(row.createdAt), "dd MMM yyyy HH:mm")}
          >
            {formatDistanceToNow(new Date(row.createdAt), { addSuffix: true })}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        className: "w-[1%] whitespace-nowrap",
        cell: (row) => (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setSelected(row)}
          >
            Open
          </Button>
        ),
      },
    );

    return base;
  }, [isInbox]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isInbox ? "App feedback inbox" : "App feedback"}
        description={
          isInbox
            ? "Triage product issues and suggestions from staff across SAMU."
            : "Tell Admin about bugs, rough edges, or ideas to improve SAMU."
        }
        actions={
          <Button type="button" onClick={() => setComposeOpen(true)}>
            <MessageCirclePlus className="h-4 w-4" />
            New feedback
          </Button>
        }
      />

      <FilterBar
        filters={
          <>
            <FilterSelect
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
              placeholder="Status"
              allLabel="All statuses"
              options={STATUS_OPTIONS}
              widthClass="w-[180px]"
            />
            <FilterSelect
              value={categoryFilter}
              onChange={(value) => {
                setCategoryFilter(value);
                setPage(1);
              }}
              placeholder="Category"
              allLabel="All categories"
              options={CATEGORY_OPTIONS}
              widthClass="w-[180px]"
            />
          </>
        }
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={items}
          getRowId={(row) => row.id}
          emptyTitle={isInbox ? "Inbox is empty" : "No submissions yet"}
          emptyDescription={
            isInbox
              ? "Try a different status or category, or wait for staff to send feedback."
              : "Use New feedback to send your first note to Admin."
          }
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          onPageChange={setPage}
        />
      )}

      <Dialog
        open={composeOpen}
        onOpenChange={(open) => {
          setComposeOpen(open);
          if (!open) resetCompose();
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New feedback</DialogTitle>
            <DialogDescription>
              Share an issue, suggestion, or other note with the operations
              team.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
            <label className="block space-y-1.5 text-sm">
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
            <label className="block space-y-1.5 text-sm">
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
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Details</span>
              <textarea
                className="min-h-32 w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="What happened, where, and what you expected?"
                required
                minLength={10}
                maxLength={4000}
              />
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setComposeOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Sending…" : "Send feedback"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{selected.subject}</DialogTitle>
                <DialogDescription>
                  {staffFeedbackCategoryLabel(selected.category)}
                  {isInbox
                    ? ` · ${selected.author.name} · ${authorRoleLabel(selected.author.role)}`
                    : ""}
                  {" · "}
                  {format(new Date(selected.createdAt), "dd MMM yyyy HH:mm")}
                </DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-2">
                <StatusBadge
                  label={staffFeedbackStatusLabel(selected.status)}
                  tone={statusTone(selected.status)}
                />
                {isInbox && selected.author.email ? (
                  <span className="text-xs text-foreground-muted">
                    {selected.author.email}
                  </span>
                ) : null}
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {selected.body}
              </p>
              {isInbox ? (
                <DialogFooter className="gap-2 sm:justify-start">
                  {selected.status !== "acknowledged" ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={updatingStatus}
                      onClick={() =>
                        void onStatusChange(selected.id, "acknowledged")
                      }
                    >
                      Acknowledge
                    </Button>
                  ) : null}
                  {selected.status !== "closed" ? (
                    <Button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void onStatusChange(selected.id, "closed")}
                    >
                      Close
                    </Button>
                  ) : null}
                  {selected.status !== "open" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={updatingStatus}
                      onClick={() => void onStatusChange(selected.id, "open")}
                    >
                      Reopen
                    </Button>
                  ) : null}
                </DialogFooter>
              ) : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
