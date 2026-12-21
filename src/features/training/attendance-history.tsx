"use client";

import { useState } from "react";
import { CalendarCheck, CalendarX, Percent } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { KpiCard } from "@/components/shared/kpi-card";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import type {
  AttendanceHistoryItem,
  AttendanceStatus,
  AttendanceSummary,
} from "@/lib/api/training";

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  attended: "Attended",
  missed: "Missed",
  open: "Open today",
  upcoming: "Upcoming",
};

const STATUS_TONE: Record<AttendanceStatus, StatusTone> = {
  attended: "success",
  missed: "danger",
  open: "info",
  upcoming: "neutral",
};

const PAGE_SIZE = 10;

/** Tone for the headline rate: green ≥ 80%, amber ≥ 50%, red below. */
function rateTone(rate: number | null): StatusTone {
  if (rate === null) return "neutral";
  if (rate >= 80) return "success";
  if (rate >= 50) return "warning";
  return "danger";
}

/**
 * Attendance KPIs plus a paged session-by-session history.
 * Shared by the agent's own page and the staff-facing agent profile so both
 * always show the same numbers.
 */
export function AttendanceHistory({
  data,
  emptyDescription,
}: {
  data: AttendanceSummary;
  emptyDescription: string;
}) {
  const [page, setPage] = useState(1);
  const { summary, sessions } = data;
  const slice = sessions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const columns: DataTableColumn<AttendanceHistoryItem>[] = [
    {
      id: "session",
      header: "Session",
      cell: (row) => (
        <span className="font-medium">{row.title ?? "Training session"}</span>
      ),
    },
    { id: "date", header: "Date", cell: (row) => row.sessionDate },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          label={STATUS_LABEL[row.status]}
          tone={STATUS_TONE[row.status]}
        />
      ),
    },
    {
      id: "checkedIn",
      header: "Checked in",
      cell: (row) =>
        row.checkedInAt ? new Date(row.checkedInAt).toLocaleString() : "—",
    },
    {
      id: "note",
      header: "Coordinator note",
      cell: (row) => (
        <span className="text-foreground-secondary">
          {row.followUpNote ?? "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Attendance rate"
          value={summary.ratePercent === null ? "—" : `${summary.ratePercent}%`}
          context={
            summary.total === 0
              ? "No closed sessions yet"
              : `${summary.attended} of ${summary.total} sessions`
          }
          icon={Percent}
          className={
            rateTone(summary.ratePercent) === "danger"
              ? "border-danger/30"
              : undefined
          }
        />
        <KpiCard title="Attended" value={summary.attended} icon={CalendarCheck} />
        <KpiCard title="Missed" value={summary.missed} icon={CalendarX} />
      </div>

      <DataTable
        data={slice}
        getRowId={(row) => row.sessionId}
        columns={columns}
        page={page}
        pageSize={PAGE_SIZE}
        total={sessions.length}
        onPageChange={sessions.length > PAGE_SIZE ? setPage : undefined}
        emptyTitle="No training sessions yet"
        emptyDescription={emptyDescription}
      />
    </div>
  );
}
