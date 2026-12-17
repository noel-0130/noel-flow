"use client";

import Link from "next/link";
import { issueHref } from "@/lib/issue-href";
import { useEffect, useRef, useState } from "react";
import { notificationsApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { createRealtimeSocket } from "@/lib/realtime";
import type { Notification } from "@/lib/types";
import { Button } from "@/components/ui";

function label(n: Notification): string {
  const issue = `#${n.issue.number} ${n.issue.title}`;
  switch (n.type) {
    case "ISSUE_ASSIGNED":
      return `${n.actor.email} assigned you to ${issue}`;
    case "ISSUE_STATUS_CHANGED":
      return `${n.actor.email} changed ${issue} from ${n.metadata.from ?? "?"} to ${n.metadata.to ?? "?"}`;
    case "COMMENT_CREATED":
      return `${n.actor.email} commented on ${issue}`;
    default:
      return `Update on ${issue}`;
  }
}

export function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const result = await notificationsApi.list({ take: 10 });
      setItems(result.items);
      setUnreadCount(result.unreadCount);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await notificationsApi.list({ take: 10 });
        if (!active) return;
        setItems(result.items);
        setUnreadCount(result.unreadCount);
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Failed to load notifications");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const socket = createRealtimeSocket();
    socket.on("notification:created", (payload: { notification: Notification }) => {
      const n = payload.notification;
      setItems((prev) => [n, ...prev.filter((x) => x.id !== n.id)].slice(0, 10));
      setUnreadCount((c) => c + (n.readAt ? 0 : 1));
    });
    socket.connect();
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  async function markRead(id: string) {
    try {
      const updated = await notificationsApi.markRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // keep UI stable; next load will reconcile
    }
  }

  async function markAllRead() {
    try {
      await notificationsApi.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
      setUnreadCount(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to mark all as read");
    }
  }

  return (
    <div className="relative" ref={rootRef}>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Notifications"
        aria-expanded={open}
        aria-description={`${unreadCount} unread`}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void load();
        }}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3zM9 20q3 3 6 0"/>
        </svg>
        <span className="sr-only">Notifications{unreadCount > 0 ? ` (${unreadCount})` : ""}</span>
        {unreadCount > 0 && <span aria-hidden className="rounded-full bg-indigo-600 px-1.5 text-[11px] font-semibold text-white">{unreadCount}</span>}
      </Button>

      {open ? (
        <div className="fixed right-4 top-14 z-20 flex max-h-[calc(100dvh-5rem)] w-96 max-w-[calc(100vw-2rem)] flex-col rounded-xl border border-zinc-200 bg-white p-2 shadow-lg lg:absolute lg:top-full lg:right-0 lg:mt-2">
          <div className="mb-2 flex items-center justify-between gap-2 px-2">
            <p className="text-sm font-medium text-zinc-900">Notifications</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="text-xs text-zinc-500 hover:text-zinc-900"
                onClick={() => void load()}
              >
                Refresh
              </button>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  className="text-xs text-zinc-500 hover:text-zinc-900"
                  onClick={() => void markAllRead()}
                >
                  Mark all read
                </button>
              ) : null}
            </div>
          </div>

          {error ? <p className="px-2 py-2 text-sm text-red-600">{error}</p> : null}
          {loading && items.length === 0 ? (
            <p className="px-2 py-3 text-sm text-zinc-500">Loading…</p>
          ) : null}
          {!loading && items.length === 0 && !error ? (
            <p className="px-2 py-3 text-sm text-zinc-500">No notifications yet.</p>
          ) : null}

          <ul className="min-h-0 max-h-96 overflow-auto">
            {items.map((n) => (
              <li key={n.id} className={`rounded px-2 py-2 ${n.readAt ? "" : "bg-zinc-50"}`}>
                <Link
                  href={issueHref(n.workspaceId, n.projectId, n.issueId)}
                  className="block text-sm text-zinc-800 hover:text-zinc-950"
                  onClick={() => {
                    if (!n.readAt) void markRead(n.id);
                    setOpen(false);
                  }}
                >
                  <span className="block">{label(n)}</span>
                  <span className="mt-1 block text-xs text-zinc-500">
                    {formatDateTime(n.createdAt)}
                    {!n.readAt ? " · unread" : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
