type HealthResponse = {
  status: string;
  service: string;
  timestamp: string;
};

async function getApiHealth(): Promise<HealthResponse> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
  const response = await fetch(`${apiUrl}/health`, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`API health check failed: ${response.status}`);
  }

  return (await response.json()) as HealthResponse;
}

export default async function Home() {
  let health: HealthResponse | null = null;
  let error: string | null = null;

  try {
    health = await getApiHealth();
  } catch (err) {
    error = err instanceof Error ? err.message : "Unknown error";
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-6 py-16">
      <div className="space-y-2">
        <p className="text-sm font-medium text-zinc-500">DevFlow</p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Project management platform foundation
        </h1>
        <p className="text-zinc-600">
          Frontend and backend are initialized. Product features are not implemented yet.
        </p>
      </div>

      <section className="rounded-lg border border-zinc-200 bg-white p-5">
        <h2 className="text-lg font-medium">Backend connection</h2>
        {health ? (
          <div className="mt-3 space-y-1 text-sm text-zinc-700">
            <p>
              Status: <span className="font-medium text-green-700">{health.status}</span>
            </p>
            <p>Service: {health.service}</p>
            <p>Timestamp: {health.timestamp}</p>
          </div>
        ) : (
          <div className="mt-3 text-sm text-red-700">
            <p>Unable to reach API health endpoint.</p>
            <p className="mt-1 text-zinc-600">{error}</p>
          </div>
        )}
      </section>
    </main>
  );
}
