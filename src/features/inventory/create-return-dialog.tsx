"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth/auth-context";
import {
  RETURN_REASON_OPTIONS,
  createQuantityStockReturn,
  createStockReturn,
  getAvailableStockUnits,
  getStockBalances,
  getStockTypes,
  isQuantityTrackedType,
  type AvailableStockUnit,
  type ReturnReasonCode,
  type StockBalanceSummaryRow,
  type StockItemType,
} from "@/lib/api/stock";

const PAGE_SIZE = 25;

interface CreateReturnDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
  /** Prefer SIM quantity mode when the dialog opens (holder with qty stock). */
  defaultMode?: "serials" | "quantity";
  /** Prefill quantity type (e.g. from My stock panel). */
  defaultTypeKey?: string;
}

export function CreateReturnDialog({
  open,
  onOpenChange,
  onCreated,
  defaultMode,
  defaultTypeKey,
}: CreateReturnDialogProps) {
  const { user } = useAuth();
  const [units, setUnits] = useState<AvailableStockUnit[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [types, setTypes] = useState<StockItemType[]>([]);
  const [qtyBalances, setQtyBalances] = useState<StockBalanceSummaryRow[]>(
    [],
  );
  const [selected, setSelected] = useState<Map<string, AvailableStockUnit>>(
    new Map(),
  );
  const [reasonCode, setReasonCode] = useState<ReturnReasonCode>("no_sales");
  const [otherReason, setOtherReason] = useState("");
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeKey, setTypeKey] = useState("all");
  const [returnMode, setReturnMode] = useState<"serials" | "quantity">(
    "serials",
  );
  const [qtyTypeKey, setQtyTypeKey] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [qtyOnHand, setQtyOnHand] = useState<number | null>(null);
  const [loadingQty, setLoadingQty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.role === "ADMIN";
  const quantityTypes = useMemo(() => {
    const fromCatalog = types.filter((t) => isQuantityTrackedType(t));
    if (fromCatalog.length > 0) return fromCatalog;
    // Balances still expose SIM pools if the types catalog is stale/empty.
    const seen = new Set<string>();
    const fromBalances: StockItemType[] = [];
    for (const row of qtyBalances) {
      if (!isQuantityTrackedType(row.type) || seen.has(row.type.key)) continue;
      seen.add(row.type.key);
      fromBalances.push({
        id: row.type.id,
        key: row.type.key,
        label: row.type.label,
        enabled: true,
        sortOrder: 0,
        trackingMode: row.type.trackingMode ?? "quantity",
        unitCount: 0,
        updatedAt: "",
      });
    }
    return fromBalances;
  }, [types, qtyBalances]);
  const canUseQuantityMode = !isAdmin && quantityTypes.length > 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qtyNumber = Math.max(1, Number(quantity) || 1);
  const remainingAfter =
    qtyOnHand != null ? Math.max(0, qtyOnHand - qtyNumber) : null;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadUnits = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    try {
      const pageData = await getAvailableStockUnits({
        page,
        pageSize: PAGE_SIZE,
        search: debouncedSearch || undefined,
        typeKey: typeKey === "all" ? undefined : typeKey,
        holderUserId: user?.role === "ADMIN" ? user.userId : undefined,
      });
      setUnits(pageData.data);
      setTotal(pageData.total);
    } catch (err) {
      toast.error("Could not load returnable units", {
        description: err instanceof Error ? err.message : undefined,
      });
      setUnits([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [open, page, debouncedSearch, typeKey, user?.role, user?.userId]);

  useEffect(() => {
    if (!open) return;
    setSelected(new Map());
    setReasonCode("no_sales");
    setOtherReason("");
    setNote("");
    setSearch("");
    setDebouncedSearch("");
    setTypeKey("all");
    setQuantity("1");
    setQtyOnHand(null);
    setPage(1);
    setReturnMode("serials");
    setQtyTypeKey("");
    setQtyBalances([]);

    let cancelled = false;
    void Promise.all([
      getStockTypes().catch(() => [] as StockItemType[]),
      user?.role !== "ADMIN"
        ? getStockBalances({ mine: true }).catch(() => [])
        : Promise.resolve([] as StockBalanceSummaryRow[]),
    ])
      .then(([rows, balances]) => {
        if (cancelled) return;
        const enabled = rows.filter((t) => t.enabled);
        setTypes(enabled);
        setQtyBalances(balances);

        const qtyTypes = [
          ...enabled.filter((t) => isQuantityTrackedType(t)),
          ...balances
            .filter((b) => isQuantityTrackedType(b.type))
            .map((b) => b.type),
        ];
        const qtyKeys = [...new Set(qtyTypes.map((t) => t.key))];
        if (user?.role === "ADMIN" || qtyKeys.length === 0) {
          setReturnMode("serials");
          return;
        }

        const preferQuantity = defaultMode !== "serials";
        setReturnMode(preferQuantity ? "quantity" : "serials");

        const balanceByKey = new Map(
          balances.map((row) => [row.type.key, row.quantity] as const),
        );
        const preferredFromProp =
          defaultTypeKey && qtyKeys.includes(defaultTypeKey)
            ? defaultTypeKey
            : null;
        const withStock = qtyKeys
          .map((key) => ({
            key,
            qty: balanceByKey.get(key) ?? 0,
          }))
          .sort((a, b) => b.qty - a.qty);
        const bestWithStock = withStock.find((row) => row.qty > 0)?.key;
        setQtyTypeKey(
          preferredFromProp ?? bestWithStock ?? qtyKeys[0] ?? "",
        );
      })
      .catch(() => {
        if (!cancelled) {
          setTypes([]);
          setQtyBalances([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, user?.role, defaultMode, defaultTypeKey]);

  useEffect(() => {
    if (returnMode === "serials") void loadUnits();
  }, [loadUnits, returnMode]);

  useEffect(() => {
    if (!open || returnMode !== "quantity" || !qtyTypeKey) {
      setQtyOnHand(null);
      return;
    }
    let cancelled = false;
    setLoadingQty(true);
    void getStockBalances({ typeKey: qtyTypeKey, mine: true })
      .then((rows) => {
        if (cancelled) return;
        setQtyOnHand(rows[0]?.quantity ?? 0);
      })
      .catch(() => {
        if (!cancelled) setQtyOnHand(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingQty(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, returnMode, qtyTypeKey]);

  const pageIds = useMemo(() => units.map((u) => u.id), [units]);
  const allOnPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  function toggle(unit: AvailableStockUnit) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(unit.id)) next.delete(unit.id);
      else next.set(unit.id, unit);
      return next;
    });
  }

  function togglePage() {
    setSelected((prev) => {
      const next = new Map(prev);
      if (allOnPageSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const unit of units) next.set(unit.id, unit);
      }
      return next;
    });
  }

  function buildNote(): string | undefined {
    const parts: string[] = [];
    if (reasonCode === "other" && otherReason.trim()) {
      parts.push(`Other reason: ${otherReason.trim()}`);
    }
    if (note.trim()) parts.push(note.trim());
    return parts.length ? parts.join("\n") : undefined;
  }

  async function handleQuantityReturn() {
    if (reasonCode === "other" && !otherReason.trim()) {
      toast.error("Please specify the return reason");
      return;
    }
    if (!qtyTypeKey) {
      toast.error("Choose a SIM type to return");
      return;
    }
    if (qtyOnHand == null || qtyOnHand < 1) {
      toast.error("No SIMs on hand to return");
      return;
    }
    if (qtyNumber > qtyOnHand) {
      toast.error(`Only ${qtyOnHand} on hand`);
      return;
    }
    if (isAdmin) {
      toast.error("Quantity returns are for TC/COA holders");
      return;
    }

    setSaving(true);
    const result = await createQuantityStockReturn({
      typeKey: qtyTypeKey,
      quantity: qtyNumber,
      reasonCode,
      note: buildNote(),
      submit: true,
    });
    setSaving(false);
    if (!result.ok) {
      toast.error("Could not return SIMs", { description: result.error });
      return;
    }
    toast.success(
      `Submitted ${qtyNumber} SIM${qtyNumber === 1 ? "" : "s"} for return`,
      {
        description:
          remainingAfter != null
            ? `${remainingAfter.toLocaleString()} remaining on hand · waiting for office confirmation`
            : "Waiting for office confirmation",
      },
    );
    onOpenChange(false);
    onCreated(result.data.id);
  }

  async function handleSerialCreate(submit: boolean) {
    if (reasonCode === "other" && !otherReason.trim()) {
      toast.error("Please specify the return reason");
      return;
    }
    if (selected.size === 0) {
      toast.error("Select at least one serial");
      return;
    }

    setSaving(true);
    const result = await createStockReturn({
      unitIds: [...selected.keys()],
      reasonCode,
      note: buildNote(),
      submit,
    });
    setSaving(false);
    if (!result.ok) {
      toast.error("Could not create return", { description: result.error });
      return;
    }
    toast.success(submit ? "Return submitted" : "Return draft saved");
    onOpenChange(false);
    onCreated(result.data.id);
  }

  const selectedList = useMemo(() => [...selected.values()], [selected]);
  const quantityDisabled =
    saving ||
    !qtyTypeKey ||
    qtyOnHand == null ||
    qtyOnHand < 1 ||
    qtyNumber > qtyOnHand ||
    (reasonCode === "other" && !otherReason.trim());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Return devices to office</DialogTitle>
          <DialogDescription>
            {returnMode === "quantity"
              ? "Return unused SIMs by count — no serial numbers needed. They leave your on-hand balance on submit; warehouse stock updates after the office confirms receipt."
              : "Return serialized devices by serial. Stock moves after you and the office both confirm."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {canUseQuantityMode ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={returnMode === "quantity" ? "default" : "secondary"}
                onClick={() => setReturnMode("quantity")}
              >
                Return SIMs by quantity
              </Button>
              <Button
                type="button"
                size="sm"
                variant={returnMode === "serials" ? "default" : "secondary"}
                onClick={() => setReturnMode("serials")}
              >
                Return by serial
              </Button>
            </div>
          ) : isAdmin ? (
            <p className="rounded-[var(--radius-md)] border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              SIM quantity returns are available on the TC/COA account that holds
              the SIMs. Admins only return serialized devices from this dialog.
            </p>
          ) : null}

          <FormField label="Reason" required>
            <Select
              value={reasonCode}
              onValueChange={(value) =>
                setReasonCode(value as ReturnReasonCode)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RETURN_REASON_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          {reasonCode === "other" ? (
            <FormField label="Specify reason" htmlFor="other-reason" required>
              <Input
                id="other-reason"
                value={otherReason}
                onChange={(e) => setOtherReason(e.target.value)}
                placeholder="Why are you returning these devices?"
                maxLength={500}
              />
            </FormField>
          ) : null}

          {returnMode === "quantity" && canUseQuantityMode ? (
            <div className="space-y-3">
              <FormField label="SIM type" required>
                <Select value={qtyTypeKey} onValueChange={setQtyTypeKey}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {quantityTypes.map((type) => (
                      <SelectItem key={type.key} value={type.key}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <div className="rounded-[var(--radius-md)] border border-border p-3 text-sm">
                <p className="text-muted-foreground">On hand</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {loadingQty ? "…" : (qtyOnHand ?? 0).toLocaleString()}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  SIMs are tracked as a count. Enter how many unused cards to
                  send back — serials are only needed when you sell or activate.
                  The office must confirm receipt before warehouse stock
                  increases.
                </p>
              </div>

              <FormField
                label="Quantity to return"
                htmlFor="return-qty"
                required
              >
                <Input
                  id="return-qty"
                  type="number"
                  min={1}
                  max={qtyOnHand ?? 100000}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </FormField>

              {!loadingQty && qtyOnHand != null && qtyOnHand > 0 ? (
                <p className="text-xs text-muted-foreground">
                  After submit you will have{" "}
                  <span className="font-medium tabular-nums text-foreground">
                    {remainingAfter?.toLocaleString() ?? "—"}
                  </span>{" "}
                  on hand (pending office confirm).
                </p>
              ) : null}

              {!loadingQty && qtyOnHand === 0 ? (
                <p className="text-xs text-destructive">
                  No SIMs on hand for this type. Accept an assignment first, or
                  pick another type.
                </p>
              ) : null}
            </div>
          ) : (
            <FormField label="Devices" required>
              <div className="space-y-3 rounded-[var(--radius-md)] border border-border p-3">
                <p className="text-xs text-muted-foreground">
                  {canUseQuantityMode
                    ? "Routers, smartphones, and other serialized stock. Use “Return SIMs by quantity” above for unused SIM cards."
                    : "Routers, smartphones, and other serialized stock."}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search serial…"
                    className="sm:flex-1"
                  />
                  <Select
                    value={typeKey}
                    onValueChange={(value) => {
                      setTypeKey(value);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="sm:w-56">
                      <SelectValue placeholder="All types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All types</SelectItem>
                      {types
                        .filter((t) => !isQuantityTrackedType(t))
                        .map((type) => (
                          <SelectItem key={type.key} value={type.key}>
                            {type.label}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={togglePage}
                      disabled={units.length === 0 || loading}
                    />
                    Select page
                  </label>
                  <span>
                    {selected.size} selected · {total} match
                    {total === 1 ? "" : "es"}
                  </span>
                </div>

                <div className="max-h-64 overflow-y-auto rounded-md border border-border/70">
                  {loading ? (
                    <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                      Loading…
                    </p>
                  ) : units.length === 0 ? (
                    <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                      No returnable serialized units match these filters.
                    </p>
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 bg-surface text-xs uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th className="w-10 px-3 py-2 font-medium" />
                          <th className="px-3 py-2 font-medium">Serial</th>
                          <th className="px-3 py-2 font-medium">Type</th>
                          <th className="px-3 py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {units.map((unit) => (
                          <tr
                            key={unit.id}
                            className="border-t border-border/60 hover:bg-muted/30"
                          >
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={selected.has(unit.id)}
                                onChange={() => toggle(unit)}
                                aria-label={`Select ${unit.serial}`}
                              />
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {unit.serial}
                            </td>
                            <td className="px-3 py-2 text-muted-foreground">
                              {unit.type.label}
                            </td>
                            <td className="px-3 py-2 capitalize text-muted-foreground">
                              {unit.status.replaceAll("_", " ")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>

                {selectedList.length > 0 ? (
                  <div className="space-y-1.5 border-t border-border pt-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Selected serials
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedList.slice(0, 12).map((unit) => (
                        <button
                          key={unit.id}
                          type="button"
                          className="rounded-md border border-border bg-muted/40 px-2 py-0.5 font-mono text-xs hover:bg-muted"
                          onClick={() => toggle(unit)}
                          title="Click to remove"
                        >
                          {unit.serial} ×
                        </button>
                      ))}
                      {selectedList.length > 12 ? (
                        <span className="px-1 text-xs text-muted-foreground">
                          +{selectedList.length - 12} more
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            </FormField>
          )}

          <FormField label="Note">
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Optional context for the office"
            />
          </FormField>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          {returnMode === "quantity" && canUseQuantityMode ? (
            <Button
              type="button"
              disabled={quantityDisabled}
              onClick={() => void handleQuantityReturn()}
            >
              {saving
                ? "Submitting…"
                : `Submit ${qtyNumber} SIM${qtyNumber === 1 ? "" : "s"}`}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={saving || selected.size === 0}
                onClick={() => void handleSerialCreate(false)}
              >
                Save draft
              </Button>
              <Button
                type="button"
                disabled={saving || selected.size === 0}
                onClick={() => void handleSerialCreate(true)}
              >
                Submit
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
