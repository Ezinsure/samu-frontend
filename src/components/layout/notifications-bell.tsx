"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "@/lib/api/notifications";
import { cn } from "@/lib/utils";

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

export function NotificationsBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const page = await listNotifications({ page: 1, pageSize: 12 });
      setItems(page.data);
      setUnreadCount(page.unreadCount);
    } catch {
      /* silent — bell is non-blocking */
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (open) {
      setLoading(true);
      void refresh().finally(() => setLoading(false));
    }
  }, [open, refresh]);

  async function onSelect(n: AppNotification) {
    if (!n.readAt) {
      const result = await markNotificationRead(n.id);
      if (result.ok) {
        setItems((prev) =>
          prev.map((row) =>
            row.id === n.id ? { ...row, readAt: result.data.readAt } : row,
          ),
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    }
    setOpen(false);
    if (n.href) router.push(n.href);
  }

  async function onMarkAll() {
    const result = await markAllNotificationsRead();
    if (!result.ok) return;
    setItems((prev) =>
      prev.map((row) => ({
        ...row,
        readAt: row.readAt ?? new Date().toISOString(),
      })),
    );
    setUnreadCount(0);
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={
            unreadCount > 0
              ? `Notifications, ${unreadCount} unread`
              : "Notifications"
          }
          className="relative"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 ? (
            <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(100vw-2rem,22rem)] p-0">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
          {unreadCount > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => void onMarkAll()}
            >
              Mark all read
            </Button>
          ) : null}
        </div>
        <DropdownMenuSeparator className="m-0" />
        <div className="max-h-80 overflow-y-auto">
          {loading && items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Loading…
            </p>
          ) : items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              No notifications yet
            </p>
          ) : (
            items.map((n) => (
              <DropdownMenuItem
                key={n.id}
                className={cn(
                  "cursor-pointer items-start gap-2 rounded-none px-3 py-2.5",
                  !n.readAt && "bg-muted/40",
                )}
                onSelect={(e) => {
                  e.preventDefault();
                  void onSelect(n);
                }}
              >
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block text-sm font-medium leading-snug">
                    {n.title}
                  </span>
                  {n.body ? (
                    <span className="line-clamp-2 block text-xs text-muted-foreground">
                      {n.body}
                    </span>
                  ) : null}
                  <span className="block text-[11px] text-muted-foreground">
                    {formatRelative(n.createdAt)}
                  </span>
                </span>
                {!n.readAt ? (
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-600" />
                ) : null}
              </DropdownMenuItem>
            ))
          )}
        </div>
        {items.some((n) => n.href?.startsWith("/agent/evaluations")) ? (
          <>
            <DropdownMenuSeparator className="m-0" />
            <div className="px-3 py-2">
              <Link
                href="/agent/evaluations"
                className="text-xs font-medium text-primary-700 hover:underline"
                onClick={() => setOpen(false)}
              >
                View all evaluations
              </Link>
            </div>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
