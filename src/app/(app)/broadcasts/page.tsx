"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import {
  clampPercent,
  isValidPercent,
  PercentAudienceControl,
} from "@/features/broadcasts/percent-audience-control";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  audienceFilterLabel,
  canManageBroadcasts,
  type BroadcastPeriodType,
  createBroadcast,
  downloadBroadcastDeliveriesCsv,
  getBroadcast,
  getBroadcastMeta,
  listBroadcastDeliveries,
  listBroadcastUsers,
  listBroadcasts,
  previewBroadcast,
  resolveBroadcastAudience,
  uploadBroadcastAttachment,
  type AudienceFilter,
  type AudiencePresetKey,
  type AudienceResolveResult,
  type BroadcastAttachment,
  type BroadcastCampaign,
  type BroadcastDelivery,
  type BroadcastEmailTemplate,
  type BroadcastHeaderImageMode,
  type BroadcastMeta,
  type BroadcastPreview,
  type BroadcastSelectableUser,
} from "@/lib/api/broadcasts";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/utils";

const HISTORY_PAGE_SIZE = 15;
const DELIVERY_PAGE_SIZE = 20;
const MAX_BROADCAST_ATTACHMENTS = 5;
const MAX_BROADCAST_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_BROADCAST_ATTACHMENT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const ALLOWED_HEADER_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function headerImageLabel(
  mode: BroadcastHeaderImageMode | undefined,
  customName?: string,
): string {
  if (mode === "holiday") return "Holiday banner";
  if (mode === "custom") return customName ? `Custom · ${customName}` : "Custom header image";
  return "No header image";
}

function formatAttachmentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const selectClass =
  "h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary-600";

const MAX_BROADCAST_CC_EMAILS = 10;
const CC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeCcEmail(value: string): string {
  return value.trim().toLowerCase();
}

function isCcEmail(value: string): boolean {
  return CC_EMAIL_PATTERN.test(normalizeCcEmail(value));
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function currentIsoWeek(): string {
  const now = new Date();
  const target = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
  );
  const day = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function formatMonthLabel(value: string): string {
  const [yRaw, mRaw] = value.split("-");
  if (!yRaw || !mRaw) return value;
  const d = new Date(Date.UTC(Number(yRaw), Number(mRaw) - 1, 1));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatWeekLabel(value: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(value);
  if (!match) return value;
  return `ISO week ${Number(match[2])} · ${match[1]}`;
}

function defaultPeriodTypeForTemplate(
  template: BroadcastEmailTemplate,
): "month" | "week" {
  return template.key === "weekly_performance_reminder" ? "week" : "month";
}

function campaignStatusTone(status: BroadcastCampaign["status"]): StatusTone {
  switch (status) {
    case "completed":
      return "success";
    case "failed":
    case "cancelled":
      return "danger";
    case "processing":
    case "queued":
      return "info";
    default:
      return "neutral";
  }
}

function deliveryStatusTone(status: string): StatusTone {
  switch (status) {
    case "sent":
      return "success";
    case "failed":
      return "danger";
    case "skipped":
      return "warning";
    case "sending":
    case "pending":
      return "info";
    default:
      return "neutral";
  }
}

function insertAtCursor(
  value: string,
  start: number,
  end: number,
  insert: string,
) {
  return {
    next: `${value.slice(0, start)}${insert}${value.slice(end)}`,
    caret: start + insert.length,
  };
}

export default function BroadcastsPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const campaignFromQuery = searchParams.get("campaign");
  const canManage = canManageBroadcasts(user);

  const [tab, setTab] = useState("compose");
  const [meta, setMeta] = useState<BroadcastMeta | null>(null);
  const [directory, setDirectory] = useState<BroadcastSelectableUser[]>([]);

  const [periodType, setPeriodType] =
    useState<BroadcastPeriodType>("month");
  const [month, setMonth] = useState(currentMonth);
  const [week, setWeek] = useState(currentIsoWeek);
  const [templateKey, setTemplateKey] = useState("monthly_coa_performance");
  const [templateCategory, setTemplateCategory] = useState<
    "all" | BroadcastEmailTemplate["category"]
  >("all");
  const [templateSearch, setTemplateSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [bodyTemplate, setBodyTemplate] = useState("");
  const [preset, setPreset] = useState<AudiencePresetKey>("active_coas");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [maxPercent, setMaxPercent] = useState(50);
  const [minPercent, setMinPercent] = useState(80);
  const [rangeMinPercent, setRangeMinPercent] = useState(5);
  const [rangeMaxPercent, setRangeMaxPercent] = useState(10);
  const [attachments, setAttachments] = useState<BroadcastAttachment[]>([]);
  const [attachmentUploading, setAttachmentUploading] = useState(false);
  const [headerImageMode, setHeaderImageMode] =
    useState<BroadcastHeaderImageMode>("none");
  const [headerImage, setHeaderImage] = useState<BroadcastAttachment | null>(
    null,
  );
  const [headerPreviewUrl, setHeaderPreviewUrl] = useState<string | null>(null);
  const [headerUploading, setHeaderUploading] = useState(false);
  const [ccEmails, setCcEmails] = useState<string[]>([]);
  const [ccInput, setCcInput] = useState("");
  const [ccError, setCcError] = useState<string | null>(null);

  const [audience, setAudience] = useState<AudienceResolveResult | null>(null);
  const [audienceLoading, setAudienceLoading] = useState(false);
  const [preview, setPreview] = useState<BroadcastPreview | null>(null);
  const [previewUserId, setPreviewUserId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [sendConfirmOpen, setSendConfirmOpen] = useState(false);
  const [pendingTemplate, setPendingTemplate] =
    useState<BroadcastEmailTemplate | null>(null);

  const [campaigns, setCampaigns] = useState<BroadcastCampaign[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCampaign, setDetailCampaign] =
    useState<BroadcastCampaign | null>(null);
  const [deliveries, setDeliveries] = useState<BroadcastDelivery[]>([]);
  const [deliveryTotal, setDeliveryTotal] = useState(0);
  const [deliveryPage, setDeliveryPage] = useState(1);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [selectedDelivery, setSelectedDelivery] =
    useState<BroadcastDelivery | null>(null);

  const activePreset = useMemo(
    () => meta?.audiencePresets.find((p) => p.key === preset),
    [meta, preset],
  );

  const audiencePresetGroups = useMemo(() => {
    const presets = meta?.audiencePresets ?? [];
    const order: Array<{
      key: "performance" | "roles" | "directory" | "other";
      label: string;
    }> = [
      { key: "performance", label: "Performance" },
      { key: "roles", label: "Roles" },
      { key: "directory", label: "Directory" },
      { key: "other", label: "Other" },
    ];
    return order
      .map((group) => ({
        ...group,
        presets: presets.filter((p) => (p.group ?? "other") === group.key),
      }))
      .filter((group) => group.presets.length > 0);
  }, [meta]);

  const activeTemplate = useMemo(
    () => meta?.templates.find((t) => t.key === templateKey),
    [meta, templateKey],
  );

  const filteredTemplates = useMemo(() => {
    if (!meta) return [];
    const q = templateSearch.trim().toLowerCase();
    return meta.templates.filter((t) => {
      if (templateCategory !== "all" && t.category !== templateCategory) {
        return false;
      }
      if (!q) return true;
      return (
        t.label.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [meta, templateCategory, templateSearch]);

  const templateCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: meta?.templates.length ?? 0 };
    for (const t of meta?.templates ?? []) {
      counts[t.category] = (counts[t.category] ?? 0) + 1;
    }
    return counts;
  }, [meta]);

  const periodPayload = useMemo(
    () =>
      periodType === "week"
        ? { periodType: "week" as const, week }
        : { periodType: "month" as const, month },
    [periodType, month, week],
  );

  function applyTemplate(template: BroadcastEmailTemplate) {
    setTemplateKey(template.key);
    setSubject(template.subject);
    setBodyTemplate(template.body);
    setPreset(template.suggestedAudience);
    setPeriodType(defaultPeriodTypeForTemplate(template));
    setMonth(currentMonth());
    if (template.key === "weekly_performance_reminder") {
      setWeek(currentIsoWeek());
    }
    if (template.suggestedAudience !== "selected_users") {
      setSelectedUserIds([]);
    }
    if (template.key.startsWith("holiday_")) {
      setHeaderImageMode("holiday");
    }
    setPreview(null);
    setPendingTemplate(null);
  }

  function requestTemplate(template: BroadcastEmailTemplate) {
    if (template.key === templateKey) return;
    const dirty =
      (subject.trim() !== "" && subject !== (activeTemplate?.subject ?? "")) ||
      (bodyTemplate.trim() !== "" &&
        bodyTemplate !== (activeTemplate?.body ?? ""));
    if (dirty) {
      setPendingTemplate(template);
      return;
    }
    applyTemplate(template);
  }

  const audienceFilter: AudienceFilter = useMemo(
    () => ({
      preset,
      ...(preset === "selected_users"
        ? { userIds: selectedUserIds }
        : {}),
      ...(preset === "coa_below_percent"
        ? { maxPercent: clampPercent(maxPercent) }
        : {}),
      ...(preset === "coa_above_percent"
        ? { minPercent: clampPercent(minPercent) }
        : {}),
      ...(preset === "coa_percent_range"
        ? {
            minPercent: clampPercent(rangeMinPercent),
            maxPercent: clampPercent(rangeMaxPercent),
          }
        : {}),
    }),
    [preset, selectedUserIds, maxPercent, minPercent, rangeMinPercent, rangeMaxPercent],
  );

  const filteredDirectory = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return directory;
    return directory.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.roleLabel.toLowerCase().includes(q) ||
        (u.workingDistrict ?? "").toLowerCase().includes(q),
    );
  }, [directory, userSearch]);

  const bootstrap = useCallback(async () => {
    try {
      const [metaData, users] = await Promise.all([
        getBroadcastMeta(),
        listBroadcastUsers(),
      ]);
      setMeta(metaData);
      setDirectory(users);
      const starter =
        metaData.templates.find((t) => t.key === metaData.defaultTemplateKey) ??
        metaData.templates[0];
      if (starter) {
        setTemplateKey(starter.key);
        setSubject(starter.subject);
        setBodyTemplate(starter.body);
        setPreset(starter.suggestedAudience);
        setMonth(currentMonth());
      }
    } catch (err) {
      toast.error("Could not load broadcast tools", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const page = await listBroadcasts({
        page: historyPage,
        pageSize: HISTORY_PAGE_SIZE,
      });
      setCampaigns(page.data);
      setHistoryTotal(page.total);
    } catch (err) {
      toast.error("Could not load campaigns", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage]);

  const loadDeliveries = useCallback(
    async (campaignId: string, page: number) => {
      setDeliveryLoading(true);
      try {
        const result = await listBroadcastDeliveries(campaignId, {
          page,
          pageSize: DELIVERY_PAGE_SIZE,
        });
        setDeliveries(result.data);
        setDeliveryTotal(result.total);
      } catch (err) {
        toast.error("Could not load deliveries", {
          description: err instanceof Error ? err.message : undefined,
        });
      } finally {
        setDeliveryLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (canManage) void bootstrap();
  }, [canManage, bootstrap]);

  useEffect(() => {
    if (canManage && tab === "history") void loadHistory();
  }, [canManage, tab, loadHistory]);

  useEffect(() => {
    if (!canManage || !campaignFromQuery) return;
    let cancelled = false;
    void (async () => {
      try {
        const campaign = await getBroadcast(campaignFromQuery);
        if (cancelled) return;
        setTab("history");
        setDetailCampaign(campaign);
        setSelectedDelivery(null);
        setDeliveryPage(1);
        setDetailOpen(true);
        await loadDeliveries(campaign.id, 1);
      } catch (err) {
        if (!cancelled) {
          toast.error("Could not open that broadcast", {
            description: err instanceof Error ? err.message : undefined,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canManage, campaignFromQuery, loadDeliveries]);

  useEffect(() => {
    if (!canManage || !meta) return;
    const allowed = meta.audiencePresets.some((p) => p.key === preset);
    if (!allowed) {
      setAudience({ count: 0, sample: [] });
      return;
    }
    if (preset === "selected_users" && selectedUserIds.length === 0) {
      setAudience({ count: 0, sample: [] });
      return;
    }
    if (
      (preset === "coa_below_percent" && !isValidPercent(maxPercent)) ||
      (preset === "coa_above_percent" && !isValidPercent(minPercent)) ||
      (preset === "coa_percent_range" &&
        (!isValidPercent(rangeMinPercent) ||
          !isValidPercent(rangeMaxPercent) ||
          rangeMinPercent > rangeMaxPercent))
    ) {
      setAudience({ count: 0, sample: [] });
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setAudienceLoading(true);
      void resolveBroadcastAudience({ ...periodPayload, audienceFilter })
        .then((data) => {
          if (!cancelled) setAudience(data);
        })
        .catch((err) => {
          if (!cancelled) {
            setAudience(null);
            toast.error("Could not resolve audience", {
              description: err instanceof Error ? err.message : undefined,
            });
          }
        })
        .finally(() => {
          if (!cancelled) setAudienceLoading(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    canManage,
    meta,
    periodPayload,
    audienceFilter,
    preset,
    selectedUserIds.length,
    maxPercent,
    minPercent,
    rangeMinPercent,
    rangeMaxPercent,
  ]);

  if (user && !canManage) return <PermissionDenied />;

  function insertPlaceholder(key: string, target: "subject" | "body") {
    const token = `{${key}}`;
    if (target === "subject") {
      setSubject((prev) => `${prev}${prev.endsWith(" ") || !prev ? "" : " "}${token}`);
      return;
    }
    const el = document.getElementById(
      "broadcast-body",
    ) as HTMLTextAreaElement | null;
    if (!el) {
      setBodyTemplate((prev) => `${prev}${token}`);
      return;
    }
    const start = el.selectionStart ?? bodyTemplate.length;
    const end = el.selectionEnd ?? bodyTemplate.length;
    const { next, caret } = insertAtCursor(bodyTemplate, start, end, token);
    setBodyTemplate(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  }

  function toggleUser(id: string) {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function headerRequestFields() {
    return {
      headerImageMode,
      ...(headerImageMode === "custom" && headerImage
        ? { headerImageId: headerImage.id }
        : {}),
    };
  }

  function assertHeaderReady(): boolean {
    if (headerImageMode === "custom" && !headerImage) {
      toast.error("Upload a custom header image, or choose another header option");
      return false;
    }
    return true;
  }

  async function onPreview() {
    if (subject.trim().length < 3 || bodyTemplate.trim().length < 10) {
      toast.error("Add a subject and email body before previewing");
      return;
    }
    if (!assertHeaderReady()) return;
    setBusy(true);
    try {
      const data = await previewBroadcast({
        ...periodPayload,
        subject: subject.trim(),
        bodyTemplate: bodyTemplate.trim(),
        audienceFilter,
        previewUserId,
        ...headerRequestFields(),
      });
      setPreview(data);
      setPreviewUserId(data.recipient.id);
    } catch (err) {
      toast.error("Preview failed", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  function onSend() {
    const count = audience?.count ?? 0;
    if (count === 0) {
      toast.error("No recipients match this audience");
      return;
    }
    if (subject.trim().length < 3 || bodyTemplate.trim().length < 10) {
      toast.error("Subject and body are required");
      return;
    }
    if (!assertHeaderReady()) return;
    if (ccInput.trim()) {
      toast.error("Add the CC address, or clear the CC field, before sending");
      return;
    }
    setSendConfirmOpen(true);
  }

  function addCcEmail() {
    const parts = ccInput
      .split(/[,;\n]+/)
      .map(normalizeCcEmail)
      .filter(Boolean);
    if (parts.length === 0) {
      setCcError("Enter an email address.");
      return;
    }
    const invalid = parts.find((email) => !isCcEmail(email));
    if (invalid) {
      setCcError(`Enter a valid email address. Check “${invalid}”.`);
      return;
    }

    const next = [...ccEmails];
    for (const email of parts) {
      if (next.includes(email)) continue;
      if (next.length >= MAX_BROADCAST_CC_EMAILS) {
        setCcError(`You can CC at most ${MAX_BROADCAST_CC_EMAILS} addresses.`);
        setCcEmails(next);
        return;
      }
      next.push(email);
    }
    if (next.length === ccEmails.length) {
      setCcError(
        parts.length === 1
          ? "That address is already on the CC list."
          : "Those addresses are already on the CC list.",
      );
      return;
    }
    setCcEmails(next);
    setCcInput("");
    setCcError(null);
  }

  async function onAddAttachments(files: FileList | null) {
    if (!files || files.length === 0) return;
    const remaining = MAX_BROADCAST_ATTACHMENTS - attachments.length;
    if (remaining <= 0) {
      toast.error(`At most ${MAX_BROADCAST_ATTACHMENTS} attachments allowed`);
      return;
    }
    const selected = Array.from(files).slice(0, remaining);
    setAttachmentUploading(true);
    try {
      for (const file of selected) {
        if (
          file.type &&
          !ALLOWED_BROADCAST_ATTACHMENT_TYPES.has(file.type)
        ) {
          toast.error(`${file.name}: only PDF or images (JPEG, PNG, WebP)`);
          continue;
        }
        if (file.size <= 0 || file.size > MAX_BROADCAST_ATTACHMENT_BYTES) {
          toast.error(`${file.name}: each file must be under 10 MB`);
          continue;
        }
        const result = await uploadBroadcastAttachment(file);
        if (!result.ok) {
          toast.error(`Could not upload ${file.name}`, {
            description: result.error,
          });
          continue;
        }
        setAttachments((prev) =>
          prev.length >= MAX_BROADCAST_ATTACHMENTS
            ? prev
            : [...prev, result.data],
        );
      }
    } finally {
      setAttachmentUploading(false);
    }
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  function clearHeaderPreviewUrl() {
    setHeaderPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }

  async function onUploadHeaderImage(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    if (file.type && !ALLOWED_HEADER_IMAGE_TYPES.has(file.type)) {
      toast.error("Header image must be a JPEG, PNG, or WebP file");
      return;
    }
    if (file.size <= 0 || file.size > MAX_BROADCAST_ATTACHMENT_BYTES) {
      toast.error("Header image must be under 10 MB");
      return;
    }
    setHeaderUploading(true);
    try {
      const result = await uploadBroadcastAttachment(file);
      if (!result.ok) {
        toast.error("Could not upload header image", {
          description: result.error,
        });
        return;
      }
      clearHeaderPreviewUrl();
      setHeaderImage(result.data);
      setHeaderPreviewUrl(URL.createObjectURL(file));
      setHeaderImageMode("custom");
      setPreview(null);
    } finally {
      setHeaderUploading(false);
    }
  }

  function removeHeaderImage() {
    clearHeaderPreviewUrl();
    setHeaderImage(null);
    setPreview(null);
  }

  async function confirmSend() {
    setBusy(true);
    const result = await createBroadcast({
      ...periodPayload,
      subject: subject.trim(),
      bodyTemplate: bodyTemplate.trim(),
      templateKey,
      audienceFilter,
      attachmentIds: attachments.map((a) => a.id),
      ...headerRequestFields(),
      previewUserId,
      ccEmails,
      sendNow: true,
    });
    setBusy(false);
    if (!result.ok) {
      toast.error("Could not create campaign", { description: result.error });
      return;
    }
    setSendConfirmOpen(false);
    setAttachments([]);
    setCcEmails([]);
    setCcInput("");
    setCcError(null);
    setHeaderImageMode("none");
    setHeaderImage(null);
    clearHeaderPreviewUrl();
    toast.success(
      `Campaign queued for ${result.data.totalRecipients} recipient${result.data.totalRecipients === 1 ? "" : "s"}`,
    );
    setPreview(null);
    setTab("history");
    setHistoryPage(1);
    void loadHistory();
  }

  async function openCampaignDetail(campaign: BroadcastCampaign) {
    setDetailCampaign(campaign);
    setSelectedDelivery(null);
    setDeliveryPage(1);
    setDetailOpen(true);
    await loadDeliveries(campaign.id, 1);
  }

  async function changeDeliveryPage(page: number) {
    if (!detailCampaign) return;
    setDeliveryPage(page);
    await loadDeliveries(detailCampaign.id, page);
  }

  const historyColumns: DataTableColumn<BroadcastCampaign>[] = [
    {
      id: "subject",
      header: "Campaign",
      cell: (row) => (
        <div className="max-w-md space-y-0.5">
          <p className="font-medium leading-snug">{row.subject}</p>
          <p className="text-xs text-muted-foreground">
            {row.templateLabel ?? row.templateKey} ·{" "}
            {audienceFilterLabel(row.audienceFilter, meta?.audiencePresets)} ·{" "}
            {row.periodType === "week" && row.week
              ? formatWeekLabel(row.week)
              : row.month}
          </p>
        </div>
      ),
    },
    {
      id: "recipients",
      header: "Recipients",
      cell: (row) => (
        <span className="tabular-nums">{row.totalRecipients}</span>
      ),
    },
    {
      id: "progress",
      header: "Delivery",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          sent {row.sentCount} · failed {row.failedCount} · skipped{" "}
          {row.skippedCount}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          label={row.status}
          tone={campaignStatusTone(row.status)}
        />
      ),
    },
    {
      id: "created",
      header: "Created",
      cell: (row) => (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          <p>{new Date(row.createdAt).toLocaleString()}</p>
          <p>{row.createdBy.name}</p>
        </div>
      ),
    },
    {
      id: "actions",
      header: "",
      align: "right",
      cell: (row) => (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => void openCampaignDetail(row)}
        >
          View
        </Button>
      ),
    },
  ];

  const deliveryColumns: DataTableColumn<BroadcastDelivery>[] = [
    {
      id: "recipient",
      header: "Recipient",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.toUser.name}</p>
          <p className="text-xs text-muted-foreground">{row.toEmail}</p>
        </div>
      ),
    },
    {
      id: "subject",
      header: "Subject",
      cell: (row) => (
        <span className="line-clamp-2 max-w-xs text-sm">{row.subject}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <StatusBadge
          label={row.status}
          tone={deliveryStatusTone(row.status)}
        />
      ),
    },
    {
      id: "sent",
      header: "Sent",
      cell: (row) =>
        row.sentAt ? (
          <span className="text-xs text-muted-foreground">
            {new Date(row.sentAt).toLocaleString()}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      id: "actions",
      header: "",
      align: "right",
      cell: (row) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setSelectedDelivery(row)}
        >
          Content
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Broadcasts"
        description="Draft personalized emails with placeholders, choose a scalable audience, preview exactly what recipients will see, then review delivery history. Admins are notified in-app when a campaign is queued or finishes. Alert emails go out after sending, with one delivered example and the recipient list."
        actions={
          user?.role === "ADMIN" || user?.role === "OPERATIONS_MANAGER" ? (
            <Button type="button" variant="secondary" asChild>
              <Link href="/settings">Alert settings</Link>
            </Button>
          ) : undefined
        }
      />

      <Tabs value={tab} onValueChange={setTab} className="space-y-5">
        <TabsList>
          <TabsTrigger value="compose">Compose</TabsTrigger>
          <TabsTrigger value="history">Recent broadcasts</TabsTrigger>
        </TabsList>

        <TabsContent value="compose" className="space-y-5">
          {!meta ? (
            <div className="space-y-3">
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(20rem,0.9fr)]">
              <div className="space-y-5">
                <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-[var(--samu-shadow-card)]">
                  <div>
                    <h2 className="text-base font-semibold">Email template</h2>
                    <p className="text-sm text-muted-foreground">
                      Search and filter the catalog, then select a starter.
                      Subject and body are filled for you — edit freely after
                      selecting.
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Input
                      value={templateSearch}
                      onChange={(e) => setTemplateSearch(e.target.value)}
                      placeholder="Search templates…"
                      className="sm:max-w-xs"
                      aria-label="Search templates"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ["all", "All"],
                          ["performance", "Performance"],
                          ["warning", "Warnings"],
                          ["general", "General"],
                        ] as const
                      ).map(([key, label]) => {
                        const count = templateCategoryCounts[key] ?? 0;
                        if (key !== "all" && count === 0) return null;
                        const active = templateCategory === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setTemplateCategory(key)}
                            className={cn(
                              "rounded-md border px-2.5 py-1 text-xs font-medium transition",
                              active
                                ? "border-primary-600 bg-primary-600/10 text-primary-700"
                                : "border-border bg-background text-muted-foreground hover:border-primary-600/40",
                            )}
                          >
                            {label}
                            <span className="ml-1 tabular-nums opacity-70">
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {filteredTemplates.length === 0 ? (
                      <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
                        No templates match this search.
                      </p>
                    ) : (
                      filteredTemplates.map((template) => {
                        const selected = template.key === templateKey;
                        return (
                          <button
                            key={template.key}
                            type="button"
                            onClick={() => requestTemplate(template)}
                            className={cn(
                              "flex w-full items-start gap-3 rounded-[var(--radius-md)] border px-3 py-3 text-left transition",
                              selected
                                ? "border-primary-600 bg-primary-600/5 shadow-[var(--samu-shadow-card)]"
                                : "border-border bg-background hover:border-primary-600/50",
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                                template.category === "warning"
                                  ? "bg-warning/15 text-warning"
                                  : template.category === "performance"
                                    ? "bg-primary-600/10 text-primary-700"
                                    : "bg-muted text-muted-foreground",
                              )}
                            >
                              {template.category}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-start justify-between gap-2">
                                <span className="font-medium leading-snug">
                                  {template.label}
                                </span>
                                {selected ? (
                                  <span className="shrink-0 text-xs font-medium text-primary-700">
                                    Selected
                                  </span>
                                ) : null}
                              </span>
                              <span className="mt-1 block text-xs text-muted-foreground">
                                {template.description}
                              </span>
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </section>

                <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-[var(--samu-shadow-card)]">
                  <div>
                    <h2 className="text-base font-semibold">
                      Reporting period
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Choose whether this email refers to a calendar month or
                      an ISO week. Performance audiences still evaluate against
                      the related month.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-[minmax(12rem,16rem)_minmax(12rem,16rem)_1fr]">
                    <div className="space-y-1.5">
                      <Label htmlFor="broadcast-period-type">Period type</Label>
                      <select
                        id="broadcast-period-type"
                        className={selectClass}
                        value={periodType}
                        onChange={(e) => {
                          setPeriodType(e.target.value as BroadcastPeriodType);
                          setPreview(null);
                        }}
                      >
                        <option value="month">Month</option>
                        <option value="week">Week</option>
                      </select>
                    </div>
                    {periodType === "month" ? (
                      <div className="space-y-1.5">
                        <Label htmlFor="broadcast-month">Month</Label>
                        <Input
                          id="broadcast-month"
                          type="month"
                          value={month}
                          onChange={(e) => {
                            setMonth(e.target.value);
                            setPreview(null);
                          }}
                        />
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <Label htmlFor="broadcast-week">Week</Label>
                        <Input
                          id="broadcast-week"
                          type="week"
                          value={week}
                          onChange={(e) => {
                            setWeek(e.target.value);
                            setPreview(null);
                          }}
                        />
                      </div>
                    )}
                    <div className="flex flex-col justify-end rounded-md border border-dashed border-border bg-muted/20 px-3 py-2.5 text-sm">
                      <p className="font-medium">
                        {periodType === "week"
                          ? formatWeekLabel(week)
                          : formatMonthLabel(month)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {periodType === "week"
                          ? "Week labels use {week_label}; attainment still uses the week’s calendar month."
                          : "Used for {month} placeholders, performance figures, and audiences like 0% or above-0% COAs."}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-[var(--samu-shadow-card)]">
                  <div>
                    <h2 className="text-base font-semibold">Audience</h2>
                    <p className="text-sm text-muted-foreground">
                      Choose who should receive this broadcast. Templates
                      suggest a default audience; you can change it anytime.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="broadcast-preset">Audience preset</Label>
                    <select
                      id="broadcast-preset"
                      className={selectClass}
                      value={preset}
                      onChange={(e) => {
                        setPreset(e.target.value as AudiencePresetKey);
                        setPreview(null);
                      }}
                    >
                      {audiencePresetGroups.map((group) => (
                        <optgroup key={group.key} label={group.label}>
                          {group.presets.map((p) => (
                            <option key={p.key} value={p.key}>
                              {p.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                      {activePreset?.description}
                      {activePreset?.needsMonth
                        ? ` Evaluated using ${formatMonthLabel(month)}.`
                        : ""}
                    </p>
                  </div>

                  {preset === "coa_below_percent" ||
                  preset === "coa_above_percent" ||
                  preset === "coa_percent_range" ? (
                    <PercentAudienceControl
                      mode={
                        preset === "coa_percent_range"
                          ? "range"
                          : preset === "coa_below_percent"
                            ? "below"
                            : "above"
                      }
                      minPercent={
                        preset === "coa_percent_range"
                          ? rangeMinPercent
                          : minPercent
                      }
                      maxPercent={
                        preset === "coa_percent_range"
                          ? rangeMaxPercent
                          : maxPercent
                      }
                      onMinPercentChange={(next) => {
                        if (preset === "coa_percent_range") {
                          setRangeMinPercent(next);
                        } else {
                          setMinPercent(next);
                        }
                        setPreview(null);
                      }}
                      onMaxPercentChange={(next) => {
                        if (preset === "coa_percent_range") {
                          setRangeMaxPercent(next);
                        } else {
                          setMaxPercent(next);
                        }
                        setPreview(null);
                      }}
                      monthLabel={
                        activePreset?.needsMonth
                          ? formatMonthLabel(month)
                          : undefined
                      }
                    />
                  ) : null}

                  {preset === "selected_users" ? (
                    <div className="space-y-3 rounded-md border border-border bg-muted/20 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label htmlFor="user-search">Select recipients</Label>
                        <span className="text-xs text-muted-foreground">
                          {selectedUserIds.length} selected
                        </span>
                      </div>
                      <Input
                        id="user-search"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search by name, email, role, or district"
                      />
                      <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                        {filteredDirectory.map((u) => {
                          const checked = selectedUserIds.includes(u.id);
                          return (
                            <label
                              key={u.id}
                              className={cn(
                                "flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 text-sm hover:bg-muted/50",
                                checked && "bg-muted/40",
                              )}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() => toggleUser(u.id)}
                                className="mt-0.5"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block font-medium">
                                  {u.name}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                  {u.email} · {u.roleLabel}
                                  {u.workingDistrict
                                    ? ` · ${u.workingDistrict}`
                                    : ""}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <div className="rounded-md border border-dashed border-border px-3 py-2.5 text-sm">
                    {audienceLoading ? (
                      <p className="text-muted-foreground">
                        Resolving audience…
                      </p>
                    ) : audience ? (
                      <div className="space-y-2">
                        <p>
                          <span className="font-semibold tabular-nums">
                            {audience.count}
                          </span>{" "}
                          recipient{audience.count === 1 ? "" : "s"} matched
                        </p>
                        {audience.sample.length > 0 ? (
                          <p className="text-xs text-muted-foreground">
                            Sample:{" "}
                            {audience.sample
                              .map((s) => s.name)
                              .join(", ")}
                            {audience.count > audience.sample.length
                              ? "…"
                              : ""}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <p className="text-muted-foreground">
                        Audience preview will appear here.
                      </p>
                    )}
                  </div>
                </section>

                <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-[var(--samu-shadow-card)]">
                  <div>
                    <h2 className="text-base font-semibold">Email draft</h2>
                    <p className="text-sm text-muted-foreground">
                      Based on{" "}
                      <span className="font-medium text-foreground">
                        {activeTemplate?.label ?? "selected template"}
                      </span>
                      . Edit freely — blank lines become paragraphs. Use{" "}
                      <span className="font-mono">**bold**</span> for emphasis
                      and styled tokens like{" "}
                      <span className="font-mono">
                        {"{overall_percent_styled}"}
                      </span>{" "}
                      for colored performance numbers in the HTML email.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="broadcast-subject">Subject</Label>
                    <Input
                      id="broadcast-subject"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Hello {user_name} — your update for {month}"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label htmlFor="broadcast-body">Body</Label>
                      <span className="text-xs text-muted-foreground">
                        Use blank lines for paragraphs
                      </span>
                    </div>
                    <Textarea
                      id="broadcast-body"
                      value={bodyTemplate}
                      onChange={(e) => setBodyTemplate(e.target.value)}
                      className="min-h-[280px] font-mono text-sm leading-relaxed"
                      placeholder="Hello {user_name},&#10;&#10;Your message…"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Placeholders
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {meta.placeholders.map((ph) => (
                        <button
                          key={ph.key}
                          type="button"
                          title={`${ph.label} · e.g. ${ph.example}`}
                          className="rounded-md border border-border bg-background px-2 py-1 font-mono text-xs text-foreground transition hover:border-primary-600 hover:text-primary-700"
                          onClick={() => insertPlaceholder(ph.key, "body")}
                        >
                          {`{${ph.key}}`}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Tip: click a token to insert it at the cursor. Subject
                      stays plain text (inbox clients ignore HTML there). Body
                      supports **bold** and colored {"{…_styled}"} metrics.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <Label>Header image</Label>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Optional banner shown in the email under the SAMU
                        header. Recipients see it in the message itself, not as
                        a separate download.
                      </p>
                    </div>
                    <RadioGroup
                      value={headerImageMode}
                      onValueChange={(value) => {
                        setHeaderImageMode(value as BroadcastHeaderImageMode);
                        setPreview(null);
                      }}
                      className="gap-2"
                    >
                      <label className="flex items-center gap-2 text-sm">
                        <RadioGroupItem value="none" id="header-none" />
                        No header image
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <RadioGroupItem value="holiday" id="header-holiday" />
                        Holiday banner
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <RadioGroupItem value="custom" id="header-custom" />
                        Custom image
                      </label>
                    </RadioGroup>
                    {headerImageMode === "holiday" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src="/email/holiday-header.png"
                        alt="Holiday banner preview"
                        className="w-full rounded-md border border-border"
                      />
                    ) : null}
                    {headerImageMode === "custom" ? (
                      <div className="space-y-2">
                        <Input
                          id="broadcast-header-image"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={headerUploading || busy}
                          onChange={(e) => {
                            void onUploadHeaderImage(e.target.files);
                            e.target.value = "";
                          }}
                        />
                        {headerUploading ? (
                          <p className="text-xs text-muted-foreground">
                            Uploading header image…
                          </p>
                        ) : null}
                        {headerImage ? (
                          <div className="space-y-2">
                            {headerPreviewUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={headerPreviewUrl}
                                alt={headerImage.fileName}
                                className="w-full rounded-md border border-border"
                              />
                            ) : null}
                            <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-2.5 py-1.5 text-sm">
                              <span className="min-w-0 truncate">
                                {headerImage.fileName}
                                <span className="ml-2 text-xs text-muted-foreground">
                                  {formatAttachmentSize(headerImage.sizeBytes)}
                                </span>
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={busy}
                                onClick={() => removeHeaderImage()}
                              >
                                Remove
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            JPEG, PNG, or WebP, max 10 MB. This does not count
                            toward the attachment limit.
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label htmlFor="broadcast-attachments">Attachments</Label>
                      <span className="text-xs text-muted-foreground">
                        {attachments.length}/{MAX_BROADCAST_ATTACHMENTS} · PDF
                        or images, max 10 MB each
                      </span>
                    </div>
                    <Input
                      id="broadcast-attachments"
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      multiple
                      disabled={
                        attachmentUploading ||
                        busy ||
                        attachments.length >= MAX_BROADCAST_ATTACHMENTS
                      }
                      onChange={(e) => {
                        void onAddAttachments(e.target.files);
                        e.target.value = "";
                      }}
                    />
                    {attachmentUploading ? (
                      <p className="text-xs text-muted-foreground">
                        Uploading…
                      </p>
                    ) : null}
                    {attachments.length > 0 ? (
                      <ul className="space-y-1.5">
                        {attachments.map((a) => (
                          <li
                            key={a.id}
                            className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-2.5 py-1.5 text-sm"
                          >
                            <span className="min-w-0 truncate">
                              {a.fileName}
                              <span className="ml-2 text-xs text-muted-foreground">
                                {formatAttachmentSize(a.sizeBytes)}
                              </span>
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => removeAttachment(a.id)}
                            >
                              Remove
                            </Button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label htmlFor="broadcast-cc-email">CC</Label>
                      <span className="text-xs text-muted-foreground">
                        {ccEmails.length}/{MAX_BROADCAST_CC_EMAILS} · first
                        email, then a summary
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      These addresses are copied on the first successfully
                      delivered email, then receive one campaign summary. Paste
                      several emails separated by commas. If a CC address is
                      also a recipient, that person is not copied on their own
                      email.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        id="broadcast-cc-email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        disabled={busy}
                        value={ccInput}
                        placeholder="supervisor@solektra.rw"
                        aria-invalid={ccError ? true : undefined}
                        onChange={(event) => {
                          setCcInput(event.target.value);
                          if (ccError) setCcError(null);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            addCcEmail();
                          }
                        }}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => addCcEmail()}
                      >
                        Add
                      </Button>
                    </div>
                    {ccError ? (
                      <p className="text-xs text-destructive">{ccError}</p>
                    ) : null}
                    {ccEmails.length > 0 ? (
                      <ul className="space-y-1.5">
                        {ccEmails.map((email) => (
                          <li
                            key={email}
                            className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-2.5 py-1.5 text-sm"
                          >
                            <span className="min-w-0 truncate">{email}</span>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() =>
                                setCcEmails((current) =>
                                  current.filter((item) => item !== email),
                                )
                              }
                            >
                              Remove
                            </Button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-md border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">
                        No CC addresses. Each email goes only to its recipient.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy || attachmentUploading || headerUploading}
                      onClick={() => void onPreview()}
                    >
                      Preview email
                    </Button>
                    <Button
                      type="button"
                      disabled={
                        busy ||
                        attachmentUploading ||
                        headerUploading ||
                        (audience?.count ?? 0) === 0
                      }
                      onClick={() => onSend()}
                    >
                      {`Send to ${audience?.count ?? 0} recipient${(audience?.count ?? 0) === 1 ? "" : "s"}`}
                    </Button>
                  </div>
                </section>
              </div>

              <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
                <section className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-[var(--samu-shadow-card)]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold">Live preview</h2>
                      <p className="text-sm text-muted-foreground">
                        {formatMonthLabel(month)} · rendered for one matched
                        recipient.
                        {ccEmails.length > 0
                          ? ` CC on the first delivered email: ${ccEmails.join(", ")}.`
                          : ""}
                      </p>
                    </div>
                  </div>

                  {audience && audience.sample.length > 0 ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="preview-user">Preview as</Label>
                      <select
                        id="preview-user"
                        className={selectClass}
                        value={previewUserId ?? audience.sample[0]?.id ?? ""}
                        onChange={(e) => {
                          setPreviewUserId(e.target.value);
                          setPreview(null);
                        }}
                      >
                        {(preview &&
                        !audience.sample.some(
                          (s) => s.id === preview.recipient.id,
                        )
                          ? [preview.recipient, ...audience.sample]
                          : audience.sample
                        ).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} · {s.email}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  {preview ? (
                    <div className="space-y-3">
                      <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
                        <p className="font-medium">{preview.recipient.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {preview.recipient.email}
                          {preview.recipient.workingDistrict
                            ? ` · ${preview.recipient.workingDistrict}`
                            : ""}
                        </p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          Audience size: {preview.audienceCount}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Subject
                        </p>
                        <p className="mt-1 text-sm font-medium">
                          {preview.subject}
                        </p>
                      </div>
                      <div className="overflow-hidden rounded-md border border-border">
                        <div className="border-b border-border bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground">
                          Recipient view
                        </div>
                        <iframe
                          title="Email preview"
                          className="h-[420px] w-full bg-white"
                          sandbox=""
                          srcDoc={preview.html}
                        />
                      </div>
                      <details className="rounded-md border border-border px-3 py-2 text-sm">
                        <summary className="cursor-pointer font-medium">
                          Plain text
                        </summary>
                        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs text-muted-foreground">
                          {preview.text}
                        </pre>
                      </details>
                    </div>
                  ) : (
                    <div className="rounded-md border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                      Draft your message, then click Preview email to see the
                      personalized result.
                    </div>
                  )}
                </section>
              </aside>
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          {historyLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : (
            <DataTable
              columns={historyColumns}
              data={campaigns}
              getRowId={(row) => row.id}
              emptyTitle="No broadcasts yet"
              emptyDescription="Compose a campaign and send it — history and delivery detail will appear here."
              page={historyPage}
              pageSize={HISTORY_PAGE_SIZE}
              total={historyTotal}
              onPageChange={setHistoryPage}
            />
          )}
        </TabsContent>
      </Tabs>

      <Dialog
        open={detailOpen}
        onOpenChange={(open) => {
          setDetailOpen(open);
          if (!open) {
            setDetailCampaign(null);
            setSelectedDelivery(null);
            setDeliveries([]);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          {detailCampaign ? (
            <>
              <DialogHeader>
                <DialogTitle className="pr-8 leading-snug">
                  {detailCampaign.subject}
                </DialogTitle>
                <DialogDescription asChild>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p>
                      {audienceFilterLabel(
                        detailCampaign.audienceFilter,
                        meta?.audiencePresets,
                      )}{" "}
                      · {detailCampaign.month} ·{" "}
                      {detailCampaign.totalRecipients} recipients
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={detailCampaign.status}
                        tone={campaignStatusTone(detailCampaign.status)}
                      />
                      <span>
                        sent {detailCampaign.sentCount} · failed{" "}
                        {detailCampaign.failedCount} · skipped{" "}
                        {detailCampaign.skippedCount}
                      </span>
                    </div>
                    <p>
                      Created {new Date(detailCampaign.createdAt).toLocaleString()}{" "}
                      by {detailCampaign.createdBy.name}
                    </p>
                  </div>
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <details className="rounded-md border border-border px-3 py-2 text-sm">
                  <summary className="cursor-pointer font-medium">
                    Template used ·{" "}
                    {detailCampaign.templateLabel ?? detailCampaign.templateKey}
                  </summary>
                  <div className="mt-3 space-y-2">
                    <p>
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">
                        Subject template
                      </span>
                      <br />
                      <span className="font-mono text-xs">
                        {detailCampaign.subject}
                      </span>
                    </p>
                    <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-muted/40 p-3 font-mono text-xs">
                      {detailCampaign.bodyTemplate}
                    </pre>
                  </div>
                </details>

                {detailCampaign.headerImageMode &&
                detailCampaign.headerImageMode !== "none" ? (
                  <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Header image
                    </p>
                    <p className="mt-1">
                      {headerImageLabel(
                        detailCampaign.headerImageMode,
                        detailCampaign.headerImage?.fileName,
                      )}
                    </p>
                  </div>
                ) : null}

                {(detailCampaign.ccEmails?.length ?? 0) > 0 ? (
                  <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      CC
                    </p>
                    <p className="mt-1 break-words">
                      {detailCampaign.ccEmails!.join(", ")}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Copied on the first delivered email, then sent one
                      campaign summary.
                    </p>
                  </div>
                ) : null}

                {(detailCampaign.attachments?.length ?? 0) > 0 ? (
                  <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Attachments
                    </p>
                    <ul className="mt-1 space-y-0.5">
                      {detailCampaign.attachments!.map((a) => (
                        <li key={a.id}>
                          {a.fileName}{" "}
                          <span className="text-xs text-muted-foreground">
                            ({formatAttachmentSize(a.sizeBytes)})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!detailCampaign || deliveryTotal === 0}
                    onClick={() => {
                      void (async () => {
                        if (!detailCampaign) return;
                        try {
                          await downloadBroadcastDeliveriesCsv(
                            detailCampaign.id,
                          );
                          toast.success("Deliveries CSV downloaded");
                        } catch (err) {
                          toast.error("CSV export failed", {
                            description:
                              err instanceof Error ? err.message : undefined,
                          });
                        }
                      })();
                    }}
                  >
                    Export CSV
                  </Button>
                </div>

                {deliveryLoading ? (
                  <Skeleton className="h-48 w-full" />
                ) : (
                  <DataTable
                    columns={deliveryColumns}
                    data={deliveries}
                    getRowId={(row) => row.id}
                    emptyTitle="No deliveries"
                    emptyDescription="This campaign has no recipient rows yet."
                    page={deliveryPage}
                    pageSize={DELIVERY_PAGE_SIZE}
                    total={deliveryTotal}
                    onPageChange={(page) => void changeDeliveryPage(page)}
                  />
                )}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(pendingTemplate)}
        onOpenChange={(open) => {
          if (!open) setPendingTemplate(null);
        }}
      >
        <DialogContent className="max-w-md">
          {pendingTemplate ? (
            <>
              <DialogHeader>
                <DialogTitle>Switch template?</DialogTitle>
                <DialogDescription>
                  Replace your current draft with{" "}
                  <span className="font-medium text-foreground">
                    {pendingTemplate.label}
                  </span>
                  ? Unsaved edits to the subject and body will be overwritten.
                  Audience will switch to the template default (
                  {meta?.audiencePresets.find(
                    (p) => p.key === pendingTemplate.suggestedAudience,
                  )?.label ?? pendingTemplate.suggestedAudience}
                  ).
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setPendingTemplate(null)}
                >
                  Keep draft
                </Button>
                <Button
                  type="button"
                  onClick={() => applyTemplate(pendingTemplate)}
                >
                  Use template
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={sendConfirmOpen}
        onOpenChange={(open) => {
          if (!busy) setSendConfirmOpen(open);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Send this broadcast?</DialogTitle>
            <DialogDescription>
              Queue personalized emails to{" "}
              <span className="font-medium text-foreground">
                {audience?.count ?? 0} recipient
                {(audience?.count ?? 0) === 1 ? "" : "s"}
              </span>{" "}
              (
              {audienceFilterLabel(audienceFilter, meta?.audiencePresets)}
              ). Messages are delivered through the outbox in batches.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Performance period
              </p>
              <p className="mt-1 font-medium">{formatMonthLabel(month)}</p>
            </div>
            <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Subject
              </p>
              <p className="mt-1 font-medium leading-snug">{subject.trim()}</p>
            </div>
            {headerImageMode !== "none" ? (
              <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Header image
                </p>
                <p className="mt-1">
                  {headerImageLabel(headerImageMode, headerImage?.fileName)}
                </p>
              </div>
            ) : null}
            {attachments.length > 0 ? (
              <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Attachments
                </p>
                <p className="mt-1">
                  {attachments.map((a) => a.fileName).join(", ")}
                </p>
              </div>
            ) : null}
            {ccEmails.length > 0 ? (
              <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  CC on the first delivered email, then a summary
                </p>
                <p className="mt-1 break-words">{ccEmails.join(", ")}</p>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setSendConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => void confirmSend()}
            >
              {busy ? "Queuing…" : "Queue & send"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selectedDelivery)}
        onOpenChange={(open) => {
          if (!open) setSelectedDelivery(null);
        }}
      >
        <DialogContent className="max-w-lg">
          {selectedDelivery ? (
            <>
              <DialogHeader>
                <DialogTitle>Delivery content</DialogTitle>
                <DialogDescription>
                  {selectedDelivery.toUser.name} · {selectedDelivery.toEmail}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Subject
                  </p>
                  <p className="font-medium">{selectedDelivery.subject}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Body sent
                  </p>
                  <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-muted/30 p-3 text-xs">
                    {selectedDelivery.body ?? "Body not stored for this row."}
                  </pre>
                </div>
                {selectedDelivery.errorMessage ? (
                  <p className="text-xs text-destructive">
                    {selectedDelivery.errorMessage}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
