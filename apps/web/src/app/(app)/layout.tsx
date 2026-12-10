import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { Protected } from "@/components/protected";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Protected>
      <AppShell>{children}</AppShell>
    </Protected>
  );
}
