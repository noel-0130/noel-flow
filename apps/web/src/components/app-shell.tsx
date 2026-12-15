"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { NotificationsMenu } from "@/components/notifications-menu";
import { Button } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { Breadcrumbs, useNavigation, WorkspaceNavigation } from "./workspace-navigation";

function PanelIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-5">
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M10 4v16" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const nav = useNavigation(usePathname());
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDialogElement>(null);

  function closeDrawer() {
    panel.current?.close();
    setMobile(false);
    opener.current?.focus();
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-dvh">
      {!collapsed && !mobile && (
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-zinc-200 bg-zinc-50 lg:block">
          <WorkspaceNavigation nav={nav} close={() => {}} />
        </aside>
      )}
      {mobile && (
        <dialog
          ref={(node) => {
            panel.current = node;
            if (node && !node.open) node.showModal();
          }}
          aria-label="Navigation"
          className="m-0 h-dvh max-h-dvh w-72 max-w-[90vw] bg-zinc-50 backdrop:bg-zinc-950/40"
          onCancel={closeDrawer}
          onClick={(event) => { if (event.target === event.currentTarget) closeDrawer(); }}
        >
          <button aria-label="Close navigation" className="absolute top-4 right-3 size-9 text-xl" onClick={closeDrawer}>×</button>
          <WorkspaceNavigation nav={nav} close={closeDrawer} />
        </dialog>
      )}
      <div className="min-w-0 flex-1 bg-white">
        <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
          <div className="app-container flex h-16 items-center gap-2 sm:gap-4">
            <button className="panel-toggle hidden lg:flex" aria-expanded={!collapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed(!collapsed)}><PanelIcon /></button>
            <button ref={opener} className="panel-toggle flex lg:hidden" aria-label="Open navigation"
              onClick={() => setMobile(true)}><PanelIcon /></button>
            <Breadcrumbs nav={nav} />
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
              <NotificationsMenu />
              <span aria-hidden className="hidden size-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-800 sm:flex">
                {user?.email.slice(0, 2).toUpperCase()}
              </span>
              <span className="hidden max-w-40 truncate text-sm text-zinc-600 xl:block">{user?.email}</span>
              <Button variant="ghost" size="sm" onClick={handleLogout}>Sign out</Button>
            </div>
          </div>
        </header>
        <main className="app-container py-8">{children}</main>
      </div>
    </div>
  );
}
