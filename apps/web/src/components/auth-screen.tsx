import { AuthForm } from "@/components/auth-form";
import { DevFlowMark } from "@/components/devflow-mark";

export function AuthScreen({ mode }: { mode: "login" | "register" }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-white px-5 py-8 sm:bg-zinc-50">
      <div className="w-full max-w-md sm:rounded-2xl sm:border sm:border-zinc-200 sm:bg-white sm:p-9 sm:shadow-sm">
        <div className="mb-8 flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <DevFlowMark />
          DevFlow
        </div>
        <h1 className="mb-6 text-3xl font-semibold tracking-tight">
          {mode === "login" ? "Sign in" : "Create your account"}
        </h1>
        <AuthForm mode={mode} />
      </div>
    </main>
  );
}
