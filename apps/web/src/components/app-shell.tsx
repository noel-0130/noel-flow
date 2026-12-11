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
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-3">
          <Link
            href="/workspaces"
            className="text-sm font-semibold tracking-tight text-zinc-900"
          >
            DevFlow
          </Link>
          <div className="flex items-center gap-3">
            <NotificationsMenu />
            <span className="hidden text-sm text-zinc-500 sm:inline">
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
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
        {children}
      </main>
    </div>
  );
}
