import { AuthForm } from "@/components/auth-form";

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <div className="mb-6 space-y-1">
        <p className="text-sm font-semibold text-zinc-900">DevFlow</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Create your account
        </h1>
        <p className="text-sm text-zinc-600">
          Start managing projects and issues with your team.
        </p>
      </div>
      <AuthForm mode="register" />
    </main>
  );
}
