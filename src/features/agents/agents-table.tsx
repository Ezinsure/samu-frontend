"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, MoreVertical, Pencil } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { agentStatusTone, complianceLabel, complianceTone } from "@/lib/api";
import type { AgentRow } from "@/lib/api";
import {
  lifecycleStatusLabel,
  networkRoleLabel,
  networkRoleTone,
} from "@/lib/network-labels";

function AgentRowActions({
  row,
  canEdit,
}: {
  row: AgentRow;
  canEdit: boolean;
}) {
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${row.name}`}
        >
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      {/* Portaled menu + collisionPadding keeps first/last rows from clipping. */}
      <DropdownMenuContent
        align="end"
        side="bottom"
        sideOffset={4}
        collisionPadding={12}
        className="min-w-[10.5rem]"
      >
        <DropdownMenuItem
          onSelect={() => {
            router.push(`/agents/${row.id}`);
          }}
        >
          <Eye className="h-4 w-4" />
          View
        </DropdownMenuItem>
        {canEdit ? (
          <DropdownMenuItem
            onSelect={() => {
              router.push(`/agents/${row.id}/edit`);
            }}
          >
            <Pencil className="h-4 w-4" />
            Edit
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Certified + email + no portal yet → ready for a one-click account. */
export function isPortalReady(row: AgentRow): boolean {
  return (
    row.status === "Certified" &&
    Boolean(row.email) &&
    row.hasPortalAccount === false
  );
}

interface AgentsTableProps {
  rows: AgentRow[];
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  showCoordinator: boolean;
  canEdit: boolean;
  /** Admin/Ops: show portal status and allow selecting rows for bulk create. */
  showPortal?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string, selected: boolean) => void;
  onToggleSelectAll?: (ids: string[], selected: boolean) => void;
  onCreatePortal?: (row: AgentRow) => void;
  creatingPortalId?: string | null;
}

/** Paginated agent directory table. */
export function AgentsTable({
  rows,
  page,
  pageSize,
  total,
  onPageChange,
  showCoordinator,
  canEdit,
  showPortal = false,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onCreatePortal,
  creatingPortalId,
}: AgentsTableProps) {
  const selectable = rows.filter(isPortalReady);
  const allSelected =
    selectable.length > 0 &&
    selectable.every((row) => selectedIds?.has(row.id));

  const columns: DataTableColumn<AgentRow>[] = [
    ...(showPortal && onToggleSelect
      ? [
          {
            id: "select",
            header: "",
            className: "w-10",
            cell: (row: AgentRow) =>
              isPortalReady(row) ? (
                <Checkbox
                  checked={selectedIds?.has(row.id) ?? false}
                  onCheckedChange={(v) => onToggleSelect(row.id, v === true)}
                  aria-label={`Select ${row.name}`}
                />
              ) : null,
          },
        ]
      : []),
    {
      id: "name",
      header: "Agent",
      cell: (row) => (
        <div>
          <Link
            href={`/agents/${row.id}`}
            className="cursor-pointer font-medium text-primary-600 hover:underline"
          >
            {row.name}
          </Link>
          <p className="text-xs text-foreground-muted">{row.code}</p>
        </div>
      ),
    },
    {
      id: "location",
      header: "Location",
      cell: (row) => (
        <div>
          <p>{row.geo.district}</p>
          <p className="text-xs text-foreground-muted">
            {row.geo.sector} · {row.geo.cell}
          </p>
        </div>
      ),
    },
    { id: "phone", header: "Phone", cell: (row) => row.phone },
    ...(showCoordinator
      ? [{ id: "tc", header: "Coordinator", cell: (row: AgentRow) => row.tcName }]
      : []),
    {
      id: "network",
      header: "Network role",
      cell: (row) => (
        <StatusBadge
          label={row.networkRole ?? networkRoleLabel(row.status)}
          tone={networkRoleTone(row.status)}
        />
      ),
    },
    {
      id: "status",
      header: "Lifecycle",
      cell: (row) => (
        <StatusBadge
          label={row.lifecycleLabel ?? lifecycleStatusLabel(row.status)}
          tone={agentStatusTone(row.status)}
        />
      ),
    },
    ...(showPortal
      ? [
          {
            id: "portal",
            header: "Portal login",
            cell: (row: AgentRow) => {
              if (row.hasPortalAccount) {
                return (
                  <StatusBadge
                    label="Has account"
                    tone="success"
                    showIcon={false}
                  />
                );
              }
              if (row.status !== "Certified") {
                return (
                  <span className="text-xs text-foreground-muted">
                    Certify first
                  </span>
                );
              }
              if (!row.email) {
                return (
                  <StatusBadge
                    label="Needs email"
                    tone="warning"
                    showIcon={false}
                  />
                );
              }
              return (
                <div className="flex items-center gap-2">
                  <StatusBadge
                    label="Needs account"
                    tone="info"
                    showIcon={false}
                  />
                  {onCreatePortal ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={creatingPortalId === row.id}
                      onClick={() => onCreatePortal(row)}
                    >
                      {creatingPortalId === row.id ? "Creating…" : "Create"}
                    </Button>
                  ) : null}
                </div>
              );
            },
          },
        ]
      : []),
    {
      id: "compliance",
      header: "Visit status",
      cell: (row) => (
        <StatusBadge
          label={complianceLabel(row.compliance)}
          tone={complianceTone(row.compliance)}
        />
      ),
    },
    {
      id: "lastVisit",
      header: "Last visit",
      cell: (row) =>
        row.lastVisitAt ? new Date(row.lastVisitAt).toLocaleDateString() : "Never",
    },
    {
      id: "actions",
      header: "",
      className: "w-12",
      align: "right",
      cell: (row) => (
        <div className="flex justify-end">
          <AgentRowActions row={row} canEdit={canEdit} />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-2">
      {showPortal && onToggleSelectAll && selectable.length > 0 ? (
        <div className="flex items-center gap-2 px-1 text-sm text-foreground-secondary">
          <Checkbox
            checked={allSelected}
            onCheckedChange={(v) =>
              onToggleSelectAll(
                selectable.map((r) => r.id),
                v === true,
              )
            }
            aria-label="Select all ready agents on this page"
          />
          Select all ready on this page ({selectable.length})
        </div>
      ) : null}
      <DataTable
        data={rows}
        getRowId={(row) => row.id}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={onPageChange}
        emptyTitle="No agents found"
        emptyDescription="Try adjusting search or filters."
        columns={columns}
      />
    </div>
  );
}
