"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorText,
  Input,
  Spinner,
} from "@/components/ui";
import { ApiError, workspacesApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { WorkspaceListItem, WorkspaceRole } from "@/lib/types";

const roleTones: Record<WorkspaceRole, "amber" | "blue" | "zinc"> = {
  OWNER: "amber",
  ADMIN: "blue",
  MEMBER: "zinc",
};

export default function WorkspacesPage() {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<WorkspaceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    workspacesApi
      .list()
      .then((data) => {
        if (active) setWorkspaces(data);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof ApiError ? err.message : "Failed to load workspaces",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError("Workspace name is required");
      return;
    }

    setCreating(true);
    setFormError(null);

    try {
      const created = await workspacesApi.create(trimmed);
      router.push(`/workspaces/${created.id}`);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Failed to create workspace",
      );
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Workspaces</h1>
        <p className="text-sm text-zinc-600">
          Workspaces group your team&apos;s projects.
        </p>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-zinc-900">
          Create workspace
        </h2>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={handleCreate}
        >
          <Input
            aria-label="Workspace name"
            placeholder="Workspace name"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" disabled={creating} className="sm:w-40">
            {creating ? "Creating..." : "Create workspace"}
          </Button>
        </form>
        {formError ? (
          <div className="mt-2">
            <ErrorText>{formError}</ErrorText>
          </div>
        ) : null}
      </Card>

      {loading ? (
        <Spinner label="Loading workspaces..." />
      ) : loadError ? (
        <Card className="flex flex-col items-start gap-3 p-5">
          <ErrorText>{loadError}</ErrorText>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setLoading(true);
              setLoadError(null);
              setReloadKey((key) => key + 1);
            }}
          >
            Try again
          </Button>
        </Card>
      ) : workspaces.length === 0 ? (
        <EmptyState
          title="No workspaces yet"
          description="Create your first workspace above to start adding projects."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <Link
                href={`/workspaces/${workspace.id}`}
                className="block rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400"
              >
                <Card className="h-full p-5 transition hover:border-zinc-300 hover:shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-zinc-900">
                        {workspace.name}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-xs text-zinc-500">
                        {workspace.slug}
                      </p>
                    </div>
                    {workspace.role ? (
                      <Badge tone={roleTones[workspace.role]}>
                        {workspace.role}
                      </Badge>
                    ) : null}
                  </div>

                  <dl className="mt-4 flex gap-5 text-sm text-zinc-600">
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-zinc-400">
                        Members
                      </dt>
                      <dd className="font-medium text-zinc-800">
                        {workspace.memberCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-zinc-400">
                        Projects
                      </dt>
                      <dd className="font-medium text-zinc-800">
                        {workspace.projectCount}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-4 text-xs text-zinc-400">
                    Updated {formatDate(workspace.updatedAt)}
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
