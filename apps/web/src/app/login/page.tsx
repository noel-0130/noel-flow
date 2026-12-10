import { AuthForm } from "@/components/auth-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <div className="mb-6 space-y-1">
        <p className="text-sm font-semibold text-zinc-900">DevFlow</p>
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-sm text-zinc-600">
          Use your DevFlow account to continue.
        </p>
      </div>
      <AuthForm mode="login" />
    </main>
  );
}
