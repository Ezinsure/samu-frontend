"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadAgentNetworkCsv } from "@/lib/api/agents";
import type { AgentListFilters } from "./agent-filters";
import { ALL_VALUE } from "@/components/shared/filter-select";

type DatePreset = "this_month" | "last_3_months" | "last_6_months" | "all" | "custom";

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function rangeForPreset(preset: DatePreset): {
  createdFrom?: string;
  createdTo?: string;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (preset === "all") return {};
  if (preset === "this_month") {
    const from = new Date(today.getFullYear(), today.getMonth(), 1);
    return { createdFrom: ymd(from), createdTo: ymd(today) };
  }
  if (preset === "last_3_months") {
    const from = new Date(today.getFullYear(), today.getMonth() - 2, 1);
    return { createdFrom: ymd(from), createdTo: ymd(today) };
  }
  if (preset === "last_6_months") {
    const from = new Date(today.getFullYear(), today.getMonth() - 5, 1);
    return { createdFrom: ymd(from), createdTo: ymd(today) };
  }
  return {};
}

const PRESETS: Array<{ value: DatePreset; label: string }> = [
  { value: "this_month", label: "This month" },
  { value: "last_3_months", label: "Last 3 months" },
  { value: "last_6_months", label: "Last 6 months" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom range" },
];

interface AgentExportDialogProps {
  open: boolean;
  onClose: () => void;
  /** Current directory filters carried into the export. */
  filters: AgentListFilters;
  search: string;
}

export function AgentExportDialog({
  open,
  onClose,
  filters,
  search,
}: AgentExportDialogProps) {
  const [preset, setPreset] = useState<DatePreset>("this_month");
  const [createdFrom, setCreatedFrom] = useState(() => {
    return rangeForPreset("this_month").createdFrom ?? "";
  });
  const [createdTo, setCreatedTo] = useState(() => {
    return rangeForPreset("this_month").createdTo ?? "";
  });
  const [exporting, setExporting] = useState(false);

  const orUndefined = (value: string) =>
    value === ALL_VALUE ? undefined : value;

  const summary = useMemo(() => {
    const bits: string[] = [];
    if (search.trim()) bits.push(`search “${search.trim()}”`);
    if (filters.province !== ALL_VALUE) bits.push(filters.province);
    if (filters.district !== ALL_VALUE) bits.push(filters.district);
    if (filters.status !== ALL_VALUE) bits.push(filters.status);
    if (filters.compliance !== ALL_VALUE) bits.push(filters.compliance);
    if (filters.tcUserId !== ALL_VALUE) bits.push("selected TC");
    return bits.length > 0
      ? `Also applying: ${bits.join(" · ")}`
      : "No directory filters applied.";
  }, [filters, search]);

  function applyPreset(next: DatePreset) {
    setPreset(next);
    if (next === "custom") return;
    const range = rangeForPreset(next);
    setCreatedFrom(range.createdFrom ?? "");
    setCreatedTo(range.createdTo ?? "");
  }

  async function onExport() {
    if (preset === "custom") {
      if (!createdFrom || !createdTo) {
        toast.error("Choose both from and to dates");
        return;
      }
      if (createdFrom > createdTo) {
        toast.error("From date must be on or before to date");
        return;
      }
    }

    const range =
      preset === "custom"
        ? { createdFrom, createdTo }
        : rangeForPreset(preset);

    setExporting(true);
    try {
      await downloadAgentNetworkCsv({
        search: search.trim() || undefined,
        province: orUndefined(filters.province),
        district: orUndefined(filters.district),
        status: orUndefined(filters.status),
        compliance: orUndefined(filters.compliance),
        tcUserId: orUndefined(filters.tcUserId),
        ...range,
      });
      toast.success("Agent network CSV downloaded");
      onClose();
    } catch (err) {
      toast.error("Export failed", {
        description: err instanceof Error ? err.message : "Try again",
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export agent network</DialogTitle>
          <DialogDescription>
            Download agents by registration date (when the form was submitted).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((item) => {
              const active = preset === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => applyPreset(item.value)}
                  className={
                    active
                      ? "rounded-md border border-primary-600 bg-primary-600/10 px-2.5 py-1 text-xs font-medium text-primary-700"
                      : "rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-primary-600/40"
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {preset === "custom" ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm text-foreground-secondary" htmlFor="export-from">
                  From
                </label>
                <Input
                  id="export-from"
                  type="date"
                  value={createdFrom}
                  onChange={(e) => setCreatedFrom(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm text-foreground-secondary" htmlFor="export-to">
                  To
                </label>
                <Input
                  id="export-to"
                  type="date"
                  value={createdTo}
                  onChange={(e) => setCreatedTo(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-foreground-muted">
              {preset === "all"
                ? "All registration dates."
                : `${createdFrom} → ${createdTo}`}
            </p>
          )}

          <p className="text-xs text-foreground-muted">{summary}</p>
        </div>

        <DialogFooter className="mt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={exporting}
            onClick={() => void onExport()}
          >
            {exporting ? "Exporting…" : "Download CSV"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
