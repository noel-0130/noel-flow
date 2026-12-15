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
  Modal,
} from "@/components/ui";
import { ApiError, workspacesApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import {
  DirectoryLoading,
  Icon,
  Initials,
  Search,
} from "@/components/directory";
import { roleTones } from "@/lib/roles";
import type { WorkspaceListItem } from "@/lib/types";

export default function WorkspacesPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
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

  const filtered = workspaces.filter((w) =>
    [w.name, w.slug].some((text) =>
      text.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workspaces</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Choose a team to see its projects and members.
          </p>
        </div>
        <Button
          onClick={() => {
            setName("");
            setFormError(null);
            setOpen(true);
          }}
        >
          <Icon name="plus" /> New workspace
        </Button>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-zinc-100 pt-5">
        <Search label="Search workspaces" value={query} change={setQuery} />
        {!loading && !loadError && (
          <span className="text-xs text-zinc-500">
            {filtered.length} of {workspaces.length}
          </span>
        )}
      </div>
      <Modal
        title="Create workspace"
        open={open}
        onClose={() => !creating && setOpen(false)}
      >
        <form className="space-y-4" onSubmit={handleCreate}>
          <label className="block text-sm font-medium" htmlFor="workspace-name">
            Workspace name
          </label>
          <Input
            id="workspace-name"
            autoFocus
            aria-label="Workspace name"
            placeholder="Workspace name"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={creating}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? "Creating..." : "Create workspace"}
            </Button>
          </div>
        </form>
        {formError ? (
          <div className="mt-2">
            <ErrorText>{formError}</ErrorText>
          </div>
        ) : null}
      </Modal>

      {loading ? (
        <DirectoryLoading label="Loading workspaces..." />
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
          description="Choose New workspace to start adding projects."
        />
      ) : !filtered.length ? (
        <EmptyState
          title="No matching workspaces"
          action={
            <Button variant="secondary" onClick={() => setQuery("")}>
              Clear search
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((workspace) => (
            <li key={workspace.id}>
              <Link
                href={`/workspaces/${workspace.id}`}
                className="block h-full rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400"
              >
                <Card className="h-full p-5 transition hover:border-indigo-300 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <Initials name={workspace.name} />
                    <div className="min-w-0 flex-1">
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

                  <dl className="mt-5 flex gap-7 border-y border-zinc-100 py-4 text-sm text-zinc-600">
                    <div>
                      <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
                        <Icon name="members" /> Members
                      </dt>
                      <dd className="mt-1 text-lg font-semibold text-zinc-800">
                        {workspace.memberCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
                        <Icon name="projects" /> Projects
                      </dt>
                      <dd className="mt-1 text-lg font-semibold text-zinc-800">
                        {workspace.projectCount}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-4 flex items-center justify-between text-xs text-zinc-500">
                    Updated {formatDate(workspace.updatedAt)}{" "}
                    <Icon name="arrow" />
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
