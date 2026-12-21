"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { CoapListTable } from "@/features/coap/coap-list-table";
import { QuantityStockPanel } from "@/features/inventory/quantity-stock-panel";
import { UserDialogs } from "@/features/users/user-dialogs";
import type { UserDialogState } from "@/features/users/types";
import { roleLabelFor } from "@/lib/auth/session";
import {
  canManageStock,
  formatTransferContents,
  getHolderOverview,
  getHolderUnits,
  getStockTransfers,
  isQuantityTransfer,
  returnReasonLabel,
  stockStatusLabel,
  stockStatusTone,
  transferStatusLabel,
  transferStatusTone,
  type HolderUnitRow,
  type StockHolderOverview,
  type StockTransfer,
} from "@/lib/api/stock";
import {
  userStatusLabel,
  userStatusTone,
  type ManagedUser,
} from "@/lib/api/users";
import { useAuth } from "@/lib/auth/auth-context";
import { useUserData } from "@/lib/hooks/use-user-data";

const UNIT_PAGE_SIZE = 25;
const TRANSFER_PAGE_SIZE = 20;

function isStockHolderRole(role: ManagedUser["role"]) {
  return (
    role === "TERRITORY_COORDINATOR" ||
    role === "COMMUNITY_OPPORTUNITY_ASSOCIATE"
  );
}

interface UserDetailViewProps {
  user: ManagedUser;
  onUserChanged: () => void;
}

/** Full account workspace: identity, stock, transfer history, and related activity links. */
export function UserDetailView({ user, onUserChanged }: UserDetailViewProps) {
  const { user: viewer } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab") ?? "overview";
  const canStock = canManageStock(viewer) && isStockHolderRole(user.role);
  const [dialog, setDialog] = useState<UserDialogState | null>(null);

  const stockTab =
    requestedTab === "stock" ||
    requestedTab === "assignments" ||
    requestedTab === "returns";
  const defaultTab =
    requestedTab === "related" || (canStock && stockTab)
      ? requestedTab
      : "overview";
  const [tab, setTab] = useState(defaultTab);

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.name}
        description={`${user.email} · ${roleLabelFor(user.role)}`}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href="/users">Back</Link>
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDialog({ action: "edit", user })}
            >
              Edit details
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        <StatusBadge
          label={roleLabelFor(user.role)}
          tone="info"
          showIcon={false}
        />
        <StatusBadge
          label={userStatusLabel(user.status)}
          tone={userStatusTone(user.status)}
          showIcon={false}
        />
      </div>

      <Tabs
        value={tab}
        onValueChange={(nextTab) => {
          setTab(nextTab);
          const next = nextTab === "overview" ? "" : `?tab=${nextTab}`;
          router.replace(`/users/${user.id}${next}`);
        }}
      >
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {canStock ? <TabsTrigger value="stock">Stock</TabsTrigger> : null}
          {canStock ? (
            <TabsTrigger value="assignments">Assignments</TabsTrigger>
          ) : null}
          {canStock ? <TabsTrigger value="returns">Returns</TabsTrigger> : null}
          <TabsTrigger value="related">Related</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <UserOverviewTab user={user} onAction={(action) => setDialog({ action, user })} />
        </TabsContent>
        {canStock ? (
          <TabsContent value="stock">
            <UserStockTab userId={user.id} />
          </TabsContent>
        ) : null}
        {canStock ? (
          <TabsContent value="assignments">
            <UserTransfersTab userId={user.id} kind="assignment" />
          </TabsContent>
        ) : null}
        {canStock ? (
          <TabsContent value="returns">
            <UserTransfersTab userId={user.id} kind="return" />
          </TabsContent>
        ) : null}
        <TabsContent value="related">
          <UserRelatedTab user={user} />
        </TabsContent>
      </Tabs>

      <UserDialogs
        dialog={dialog}
        creating={false}
        onClose={() => setDialog(null)}
        onChanged={() => {
          setDialog(null);
          onUserChanged();
        }}
      />
    </div>
  );
}

/** Account identity and the same admin actions offered on the users list. */
function UserOverviewTab({
  user,
  onAction,
}: {
  user: ManagedUser;
  onAction: (action: UserDialogState["action"]) => void;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <Detail label="Email" value={user.email} />
          <Detail label="Phone" value={user.phone?.trim() || "—"} />
          <Detail
            label="Work location"
            value={
              [user.workingDistrict, user.workingProvince]
                .filter(Boolean)
                .join(", ") || "—"
            }
          />
          <Detail label="NID" value={user.nidMasked?.trim() || "—"} />
          <Detail
            label="Last active"
            value={
              user.lastActiveAt
                ? new Date(user.lastActiveAt).toLocaleString()
                : "Never"
            }
          />
          <Detail
            label="Created"
            value={new Date(user.createdAt).toLocaleString()}
          />
          {user.agentId ? (
            <div className="sm:col-span-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Linked agent
              </p>
              <Link
                href={`/agents/${user.agentId}`}
                className="font-medium hover:underline"
              >
                {user.agentName ?? "Open agent profile"}
              </Link>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Access actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => onAction("reset")}>
            Send reset link
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => onAction("password")}>
            Set password
          </Button>
          {user.status === "active" ? (
            <Button type="button" variant="secondary" size="sm" onClick={() => onAction("deactivate")}>
              Deactivate
            </Button>
          ) : (
            <Button type="button" variant="secondary" size="sm" onClick={() => onAction("activate")}>
              {user.status === "pending" ? "Approve account" : "Reactivate"}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="font-medium">{value}</p>
    </div>
  );
}

/** Current holdings: quantity pools plus serialized units on hand or in transit. */
function UserStockTab({ userId }: { userId: string }) {
  const [page, setPage] = useState(1);
  const overview = useUserData(
    () => getHolderOverview(userId),
    `user-stock-overview:${userId}`,
  );
  const units = useUserData(
    () =>
      getHolderUnits(userId, {
        page,
        pageSize: UNIT_PAGE_SIZE,
        status: "all_unsold",
      }),
    `user-stock-units:${userId}:${page}`,
  );

  const unitColumns = useMemo((): DataTableColumn<HolderUnitRow>[] => {
    return [
      {
        id: "serial",
        header: "Serial",
        cell: (row) => (
          <Link
            href={`/inventory/${row.id}`}
            className="font-mono text-sm font-medium hover:underline"
          >
            {row.serial}
          </Link>
        ),
      },
      {
        id: "type",
        header: "Type",
        cell: (row) => row.type.label,
      },
      {
        id: "status",
        header: "Status",
        cell: (row) => (
          <StatusBadge
            label={stockStatusLabel(row.status)}
            tone={stockStatusTone(row.status)}
          />
        ),
      },
      {
        id: "heldSince",
        header: "Held since",
        cell: (row) => new Date(row.heldSince).toLocaleDateString(),
      },
    ];
  }, []);

  if (overview.loading && !overview.data) {
    return <Skeleton className="h-48 w-full" />;
  }

  const data = overview.data as StockHolderOverview | null;

  return (
    <div className="space-y-5">
      {data ? (
        <div className="flex flex-wrap gap-2">
          {(data.byType ?? []).map((row) => (
            <span
              key={row.typeKey}
              className="rounded-[var(--radius-sm)] border border-border px-2.5 py-1 text-xs"
            >
              {row.typeLabel}:{" "}
              <strong>{row.withHolder + row.inTransit}</strong>
              <span className="text-muted-foreground">
                {" "}
                (hand {row.withHolder}
                {row.inTransit ? ` · transit ${row.inTransit}` : ""})
              </span>
            </span>
          ))}
          {data.pendingAssignments > 0 ? (
            <span className="rounded-[var(--radius-sm)] border border-border px-2.5 py-1 text-xs">
              {data.pendingAssignments} pending handoff
              {data.pendingAssignments === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
      ) : null}

      <QuantityStockPanel
        rows={data?.quantityBalances ?? []}
        audience="admin"
      />

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Serialized devices</h2>
        {units.loading && !units.data ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <DataTable
            columns={unitColumns}
            data={units.data?.data ?? []}
            getRowId={(row) => row.id}
            emptyTitle="No serialized devices"
            emptyDescription="Routers and smartphones held by this person will appear here. SIMs stay in quantity stock above."
            page={page}
            pageSize={UNIT_PAGE_SIZE}
            total={units.data?.total ?? 0}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}

/** Assignment or return history for this person, newest first. */
function UserTransfersTab({
  userId,
  kind,
}: {
  userId: string;
  kind: "assignment" | "return";
}) {
  const [page, setPage] = useState(1);
  const state = useUserData(
    () =>
      getStockTransfers({
        page,
        pageSize: TRANSFER_PAGE_SIZE,
        kind,
        userId,
        sort: "newest",
      }),
    `user-${kind}:${userId}:${page}`,
  );

  const columns = useMemo((): DataTableColumn<StockTransfer>[] => {
    return [
      {
        id: "created",
        header: "Created",
        cell: (row) => new Date(row.createdAt).toLocaleString(),
      },
      {
        id: "counterparty",
        header: kind === "assignment" ? "From / to" : "Holder",
        cell: (row) =>
          kind === "assignment"
            ? `${row.fromUser?.name ?? "Warehouse"} → ${row.toUser.name}`
            : (row.fromUser?.name ?? "—"),
      },
      {
        id: "contents",
        header: "Contents",
        cell: (row) => (
          <div>
            <p className="font-medium">{formatTransferContents(row)}</p>
            {isQuantityTransfer(row) ? (
              <p className="text-xs text-muted-foreground">Quantity</p>
            ) : null}
          </div>
        ),
      },
      ...(kind === "return"
        ? [
            {
              id: "reason",
              header: "Reason",
              cell: (row: StockTransfer) => returnReasonLabel(row.reasonCode),
            },
          ]
        : []),
      {
        id: "status",
        header: "Status",
        cell: (row) => (
          <StatusBadge
            label={transferStatusLabel(row.status)}
            tone={transferStatusTone(row.status)}
          />
        ),
      },
      {
        id: "open",
        header: "",
        cell: (row) => (
          <Button asChild size="sm" variant="secondary">
            <Link
              href={
                kind === "assignment"
                  ? `/inventory/assignments/${row.id}`
                  : `/inventory/returns/${row.id}`
              }
            >
              Open
            </Link>
          </Button>
        ),
      },
    ];
  }, [kind]);

  return (
    <CoapListTable
      state={state}
      columns={columns}
      page={page}
      pageSize={TRANSFER_PAGE_SIZE}
      onPageChange={setPage}
      emptyTitle={kind === "assignment" ? "No assignments" : "No returns"}
      emptyDescription={
        kind === "assignment"
          ? "Warehouse and peer handoffs for this person will appear here."
          : "Return applications from this person will appear here."
      }
    />
  );
}

/** Deep links into existing COA, TC, and agent workspaces. */
function UserRelatedTab({ user }: { user: ManagedUser }) {
  const links: Array<{ href: string; label: string; hint: string }> = [];

  if (user.role === "COMMUNITY_OPPORTUNITY_ASSOCIATE") {
    links.push({
      href: `/coa-performance?coaId=${encodeURIComponent(user.id)}`,
      label: "COA performance",
      hint: "Monthly targets, evidence, and client rows for this COA.",
    });
    links.push({
      href: `/inventory/sold?holderUserId=${encodeURIComponent(user.id)}`,
      label: "Sold stock",
      hint: "Devices and SIMs this COA sold or activated.",
    });
  }

  if (user.role === "TERRITORY_COORDINATOR") {
    links.push({
      href: `/visits?tcUserId=${encodeURIComponent(user.id)}`,
      label: "Field visits",
      hint: "Visits captured in this coordinator's territory.",
    });
    links.push({
      href: `/monthly-reports?tcUserId=${encodeURIComponent(user.id)}`,
      label: "Monthly reports",
      hint: "Reporting obligations for this coordinator.",
    });
    links.push({
      href: `/scorecards?tcUserId=${encodeURIComponent(user.id)}`,
      label: "Scorecards",
      hint: "Head Office evaluations linked to this coordinator.",
    });
    links.push({
      href: "/visit-coverage",
      label: "Visit coverage",
      hint: "Quarterly network coverage, including this coordinator's rollup.",
    });
  }

  if (user.agentId) {
    links.push({
      href: `/agents/${user.agentId}`,
      label: "Agent profile",
      hint: "Network record, visits, and coordinator assignment history.",
    });
  }

  if (links.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No extra operational views are linked for this role.
      </p>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="rounded-[var(--radius-lg)] border border-border bg-surface p-4 shadow-[var(--samu-shadow-card)] transition hover:border-primary-600/50"
        >
          <p className="font-medium">{link.label}</p>
          <p className="mt-1 text-sm text-muted-foreground">{link.hint}</p>
        </Link>
      ))}
    </div>
  );
}
