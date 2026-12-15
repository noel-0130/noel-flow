"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { NotificationsMenu } from "@/components/notifications-menu";
import { Button } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-zinc-200 bg-white">
        <div className="app-container flex items-center justify-between gap-4 py-3">
          <Link
            href="/workspaces"
            className="text-sm font-semibold tracking-tight text-zinc-900"
          >
            DevFlow
          </Link>
          <div className="flex min-w-0 items-center gap-3">
            <NotificationsMenu />
            <span className="hidden max-w-64 truncate text-sm text-zinc-500 sm:inline">
              {user?.email}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void handleLogout();
              }}
            >
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="app-container flex-1 py-8">
        {children}
      </main>
    </div>
  );
}
