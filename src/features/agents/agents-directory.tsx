"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { ALL_VALUE } from "@/components/shared/filter-select";
import { ErrorState } from "@/components/shared/error-state";
import { FilterBar } from "@/components/shared/filter-bar";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import {
  bulkCreateAgentPortalAccounts,
  canCreateAgents,
  canExportAgents,
  canManageAgents,
  createAgentPortalAccount,
  getAgentFilterOptions,
  getAgents,
  type AgentRow,
} from "@/lib/api";
import { canManageUsers } from "@/lib/api/users";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { AgentExportDialog } from "./agent-export-dialog";
import {
  AgentFilters,
  INITIAL_AGENT_FILTERS,
  type AgentListFilters,
} from "./agent-filters";
import { AgentsTable, isPortalReady } from "./agents-table";

const PAGE_SIZE = 10;

/** Converts the UI sentinel `"all"` into "no filter" for the API. */
const orUndefined = (value: string) => (value === ALL_VALUE ? undefined : value);

/** Agent directory: server-side search, filters, and pagination. */
export function AgentsDirectory() {
  const { user } = useAuth();
  const canCreate = canCreateAgents(user);
  const canManage = canManageAgents(user);
  const canExport = canExportAgents(user);
  const canPortal = canManageUsers(user);
  const isTc = user?.role === "TERRITORY_COORDINATOR";

  const [filters, setFilters] = useState(INITIAL_AGENT_FILTERS);
  const [exportOpen, setExportOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const search = useDebouncedValue(filters.search);

  /** Any filter change returns to page 1; page changes keep the filters. */
  function updateFilters(patch: Partial<AgentListFilters>) {
    setSelectedIds(new Set());
    setFilters((current) => ({
      ...current,
      page: 1,
      ...patch,
    }));
  }

  const optionsState = useAsyncData(
    () => getAgentFilterOptions(),
    `agent-filters:${user?.userId}`,
    { enabled: Boolean(user) },
  );

  const portalAccount =
    canPortal && filters.portalAccount !== ALL_VALUE
      ? (filters.portalAccount as "none" | "has")
      : undefined;

  const requestKey = JSON.stringify({
    ...filters,
    search,
    portalAccount,
    u: user?.userId,
  });
  const agentsState = useAsyncData(
    () =>
      getAgents({
        page: filters.page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        province: orUndefined(filters.province),
        district: orUndefined(filters.district),
        status: orUndefined(filters.status),
        compliance: orUndefined(filters.compliance),
        tcUserId: orUndefined(filters.tcUserId),
        portalAccount,
        sortBy: "name",
      }),
    `agents:${requestKey}`,
    { enabled: Boolean(user) },
  );

  function showCertifiedWithoutPortal() {
    updateFilters({
      status: "Certified",
      portalAccount: "none",
    });
  }

  async function createOne(row: AgentRow) {
    setCreatingId(row.id);
    const result = await createAgentPortalAccount(row.id);
    setCreatingId(null);
    if (!result.ok) {
      toast.error(`Could not create account for ${row.name}`, {
        description: result.error,
      });
      return;
    }
    toast.success(
      result.data.invite === "sent"
        ? `Invite sent to ${row.email}`
        : `Portal account created for ${row.name}`,
    );
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(row.id);
      return next;
    });
    agentsState.reload();
  }

  async function createSelected() {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    setBulkBusy(true);
    const result = await bulkCreateAgentPortalAccounts(ids);
    setBulkBusy(false);
    if (!result.ok) {
      toast.error("Bulk create failed", { description: result.error });
      return;
    }
    const { created, skipped, failed } = result.data;
    toast.success(
      `Created ${created}` +
        (skipped ? ` · skipped ${skipped}` : "") +
        (failed ? ` · failed ${failed}` : ""),
    );
    setSelectedIds(new Set());
    agentsState.reload();
  }

  const rows = agentsState.data?.data ?? [];
  const selectedReady = rows.filter(
    (r) => selectedIds.has(r.id) && isPortalReady(r),
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent network"
        description={
          isTc
            ? "Local agents who deliver COAP services in your territory."
            : "Agent network readiness across IREMBO, banking, internet, devices, insurance, and clean cooking."
        }
        actions={
          <>
            {canPortal ? (
              <Button
                type="button"
                variant="secondary"
                onClick={showCertifiedWithoutPortal}
              >
                <UserPlus className="h-4 w-4" />
                Needs portal account
              </Button>
            ) : null}
            {canExport ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setExportOpen(true)}
              >
                <Download className="h-4 w-4" />
                Export
              </Button>
            ) : null}
            {canCreate ? (
              <Button asChild>
                <Link href="/agents/new">
                  <Plus className="h-4 w-4" />
                  Add agent
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {canExport ? (
        <AgentExportDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          filters={filters}
          search={search}
        />
      ) : null}

      <FilterBar
        searchValue={filters.search}
        onSearchChange={(value) => updateFilters({ search: value })}
        searchPlaceholder="Search name, code, phone…"
        filters={
          optionsState.data ? (
            <AgentFilters
              filters={filters}
              options={optionsState.data}
              hideCoordinator={Boolean(isTc)}
              showPortalFilter={canPortal}
              onChange={updateFilters}
            />
          ) : (
            <Skeleton className="h-11 w-40" />
          )
        }
      />

      {canPortal && selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-surface px-4 py-3">
          <p className="text-sm">
            {selectedReady} selected · ready for a portal account
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setSelectedIds(new Set())}
            >
              Clear
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={bulkBusy || selectedReady === 0}
              onClick={() => void createSelected()}
            >
              {bulkBusy
                ? "Creating…"
                : `Create ${selectedReady} account${selectedReady === 1 ? "" : "s"}`}
            </Button>
          </div>
        </div>
      ) : null}

      {agentsState.error ? (
        <ErrorState
          title="Could not load agents"
          description={agentsState.error}
          onRetry={agentsState.reload}
        />
      ) : agentsState.loading || !agentsState.data ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <AgentsTable
          rows={rows}
          page={filters.page}
          pageSize={PAGE_SIZE}
          total={agentsState.data.total}
          onPageChange={(page) =>
            setFilters((current) => ({ ...current, page }))
          }
          showCoordinator={!isTc}
          canEdit={canManage}
          showPortal={canPortal}
          selectedIds={selectedIds}
          onToggleSelect={(id, selected) =>
            setSelectedIds((prev) => {
              const next = new Set(prev);
              if (selected) next.add(id);
              else next.delete(id);
              return next;
            })
          }
          onToggleSelectAll={(ids, selected) =>
            setSelectedIds((prev) => {
              const next = new Set(prev);
              for (const id of ids) {
                if (selected) next.add(id);
                else next.delete(id);
              }
              return next;
            })
          }
          onCreatePortal={(row) => void createOne(row)}
          creatingPortalId={creatingId}
        />
      )}
    </div>
  );
}
