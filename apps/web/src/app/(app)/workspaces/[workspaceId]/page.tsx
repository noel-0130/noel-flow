"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  buttonClass,
  Card,
  EmptyState,
  ErrorText,
  Input,
  Label,
  Modal,
  Spinner,
  Textarea,
} from "@/components/ui";
import { ApiError, projectsApi, workspacesApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { roleTones } from "@/lib/roles";
import type { Project, Workspace, WorkspaceRole } from "@/lib/types";

export default function WorkspaceDetailPage() {
  const params = useParams<{ workspaceId: string }>();
  const workspaceId = params.workspaceId;
  const router = useRouter();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [role, setRole] = useState<WorkspaceRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [projectName, setProjectName] = useState("");
  const [projectKey, setProjectKey] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [editing, setEditing] = useState<Project | null>(null);
  const [editName, setEditName] = useState("");
  const [editKey, setEditKey] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [deleteWorkspaceOpen, setDeleteWorkspaceOpen] = useState(false);
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);
  const [deleteWorkspaceError, setDeleteWorkspaceError] = useState<
    string | null
  >(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      workspacesApi.get(workspaceId),
      projectsApi.list(workspaceId),
      workspacesApi.list(),
    ])
      .then(([workspaceData, projectList, allWorkspaces]) => {
        if (!active) return;
        setWorkspace(workspaceData);
        setProjects(projectList);
        setRole(
          allWorkspaces.find((item) => item.id === workspaceId)?.role ?? null,
        );
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof ApiError
              ? err.message
              : "Failed to load this workspace",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspaceId, reloadKey]);

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = projectName.trim();
    const key = projectKey.trim().toUpperCase();

    if (!name || !key) {
      setCreateError("Name and key are required");
      return;
    }

    setCreating(true);
    setCreateError(null);

    try {
      await projectsApi.create(workspaceId, {
        name,
        key,
        description: projectDescription.trim() || undefined,
      });
      setProjectName("");
      setProjectKey("");
      setProjectDescription("");
      setReloadKey((value) => value + 1);
      window.dispatchEvent(new Event("devflow:navigation"));
    } catch (err) {
      setCreateError(
        err instanceof ApiError ? err.message : "Failed to create project",
      );
    } finally {
      setCreating(false);
    }
  }

  function openEdit(project: Project) {
    setEditing(project);
    setEditName(project.name);
    setEditKey(project.key);
    setEditDescription(project.description ?? "");
    setEditError(null);
  }

  async function handleUpdateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;

    const name = editName.trim();
    const key = editKey.trim().toUpperCase();

    if (!name || !key) {
      setEditError("Name and key are required");
      return;
    }

    setSaving(true);
    setEditError(null);

    try {
      await projectsApi.update(workspaceId, editing.id, {
        name,
        key,
        description: editDescription.trim(),
      });
      setEditing(null);
      setReloadKey((value) => value + 1);
      window.dispatchEvent(new Event("devflow:navigation"));
    } catch (err) {
      setEditError(
        err instanceof ApiError ? err.message : "Failed to update project",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProject() {
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      await projectsApi.remove(workspaceId, deleteTarget.id);
      setDeleteTarget(null);
      setReloadKey((value) => value + 1);
      window.dispatchEvent(new Event("devflow:navigation"));
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Failed to delete project",
      );
    } finally {
      setDeleting(false);
    }
  }

  function openSettings() {
    setWorkspaceName(workspace?.name ?? "");
    setSettingsError(null);
    setSettingsOpen(true);
  }

  async function handleRenameWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace) return;

    const name = workspaceName.trim();
    if (!name) {
      setSettingsError("Name is required");
      return;
    }

    setSavingSettings(true);
    setSettingsError(null);

    try {
      const updated = await workspacesApi.update(workspace.id, { name });
      window.dispatchEvent(new Event("devflow:navigation"));
      setWorkspace((current) =>
        current
          ? {
              ...current,
              name: updated.name,
              slug: updated.slug,
              updatedAt: updated.updatedAt,
            }
          : updated,
      );
      setSettingsOpen(false);
    } catch (err) {
      setSettingsError(
        err instanceof ApiError ? err.message : "Failed to rename workspace",
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleDeleteWorkspace() {
    if (!workspace) return;

    setDeletingWorkspace(true);
    setDeleteWorkspaceError(null);

    try {
      await workspacesApi.remove(workspace.id);
      router.push("/workspaces");
    } catch (err) {
      setDeleteWorkspaceError(
        err instanceof ApiError ? err.message : "Failed to delete workspace",
      );
    } finally {
      setDeletingWorkspace(false);
    }
  }

  const canManageWorkspace = role === "OWNER" || role === "ADMIN";
  const isOwner = role === "OWNER";
  const canDelete = canManageWorkspace;

  return (
    <div className="space-y-6">
      <Link
        href="/workspaces"
        className="inline-flex items-center text-sm text-zinc-500 transition hover:text-zinc-800"
      >
        Back to workspaces
      </Link>

      {loading ? (
        <Spinner label="Loading workspace..." />
      ) : loadError ? (
        <Card className="flex flex-col items-start gap-3 p-5">
          <ErrorText>{loadError}</ErrorText>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setLoading(true);
                setLoadError(null);
                setReloadKey((value) => value + 1);
              }}
            >
              Try again
            </Button>
            <Link href="/workspaces">
              <Button variant="ghost" size="sm">
                All workspaces
              </Button>
            </Link>
          </div>
        </Card>
      ) : workspace ? (
        <>
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-2xl font-semibold tracking-tight">
                    {workspace.name}
                  </h1>
                  {role ? (
                    <Badge tone={roleTones[role]}>{role}</Badge>
                  ) : null}
                </div>
                <p className="mt-1 font-mono text-xs text-zinc-500">
                  {workspace.slug}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/workspaces/${workspaceId}/members`}
                  className={buttonClass({ variant: "secondary", size: "sm" })}
                >
                  Members
                </Link>
                {canManageWorkspace ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={openSettings}
                  >
                    Settings
                  </Button>
                ) : null}
              </div>
            </div>

            <dl className="mt-4 flex flex-wrap gap-6 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wide text-zinc-400">
                  Members
                </dt>
                <dd className="font-medium text-zinc-800">
                  {workspace._count?.members ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-zinc-400">
                  Projects
                </dt>
                <dd className="font-medium text-zinc-800">
                  {workspace._count?.projects ?? projects.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-zinc-400">
                  Created
                </dt>
                <dd className="font-medium text-zinc-800">
                  {formatDate(workspace.createdAt)}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-zinc-900">
              Create project
            </h2>
            <form className="mt-3 space-y-3" onSubmit={handleCreateProject}>
              <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
                <div className="space-y-1.5">
                  <Label htmlFor="project-name">Name</Label>
                  <Input
                    id="project-name"
                    placeholder="Project name"
                    required
                    maxLength={100}
                    value={projectName}
                    onChange={(event) => setProjectName(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="project-key">Key</Label>
                  <Input
                    id="project-key"
                    placeholder="DEV"
                    required
                    maxLength={10}
                    pattern="[A-Za-z][A-Za-z0-9]{1,9}"
                    title="2-10 letters or numbers, starting with a letter"
                    className="font-mono uppercase"
                    value={projectKey}
                    onChange={(event) =>
                      setProjectKey(event.target.value.toUpperCase())
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="project-description">
                  Description (optional)
                </Label>
                <Textarea
                  id="project-description"
                  rows={3}
                  maxLength={2000}
                  placeholder="What is this project about?"
                  value={projectDescription}
                  onChange={(event) =>
                    setProjectDescription(event.target.value)
                  }
                />
              </div>
              {createError ? <ErrorText>{createError}</ErrorText> : null}
              <div className="flex justify-end">
                <Button type="submit" disabled={creating}>
                  {creating ? "Creating..." : "Create project"}
                </Button>
              </div>
            </form>
          </Card>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight">
                Projects
              </h2>
              <span className="text-sm text-zinc-500">
                {projects.length} total
              </span>
            </div>

            {projects.length === 0 ? (
              <EmptyState
                title="No projects yet"
                description="Create a project above to start tracking work."
              />
            ) : (
              <ul className="space-y-3">
                {projects.map((project) => (
                  <li key={project.id}>
                    <Card className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge tone="blue">{project.key}</Badge>
                            <p className="truncate text-sm font-semibold text-zinc-900">
                              {project.name}
                            </p>
                          </div>
                          {project.description ? (
                            <p className="mt-2 max-w-2xl whitespace-pre-line text-sm text-zinc-600">
                              {project.description}
                            </p>
                          ) : (
                            <p className="mt-2 text-sm text-zinc-400">
                              No description
                            </p>
                          )}
                          <p className="mt-2 text-xs text-zinc-400">
                            Created {formatDate(project.createdAt)}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/workspaces/${workspaceId}/projects/${project.id}`}
                            className={buttonClass({
                              variant: "secondary",
                              size: "sm",
                            })}
                          >
                            Issues
                          </Link>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openEdit(project)}
                          >
                            Edit
                          </Button>
                          {canDelete ? (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setDeleteTarget(project);
                                setDeleteError(null);
                              }}
                            >
                              Delete
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}

      <Modal
        open={editing !== null}
        title="Edit project"
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-project-form"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </>
        }
      >
        <form
          id="edit-project-form"
          className="space-y-4"
          onSubmit={handleUpdateProject}
        >
          <div className="space-y-1.5">
            <Label htmlFor="edit-project-name">Name</Label>
            <Input
              id="edit-project-name"
              required
              maxLength={100}
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-project-key">Key</Label>
            <Input
              id="edit-project-key"
              required
              maxLength={10}
              pattern="[A-Za-z][A-Za-z0-9]{1,9}"
              title="2-10 letters or numbers, starting with a letter"
              className="font-mono uppercase"
              value={editKey}
              onChange={(event) =>
                setEditKey(event.target.value.toUpperCase())
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-project-description">Description</Label>
            <Textarea
              id="edit-project-description"
              rows={4}
              maxLength={2000}
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
            />
          </div>
          {editError ? <ErrorText>{editError}</ErrorText> : null}
        </form>
      </Modal>

      <Modal
        open={deleteTarget !== null}
        title="Delete project"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={deleting}
              onClick={() => {
                void handleDeleteProject();
              }}
            >
              {deleting ? "Deleting..." : "Delete project"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-zinc-600">
          Delete{" "}
          <span className="font-medium text-zinc-900">
            {deleteTarget?.name}
          </span>
          ? This action cannot be undone.
        </p>
        {deleteError ? (
          <div className="mt-2">
            <ErrorText>{deleteError}</ErrorText>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={settingsOpen}
        title="Workspace settings"
        onClose={() => setSettingsOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSettingsOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="workspace-settings-form"
              disabled={savingSettings}
            >
              {savingSettings ? "Saving..." : "Save"}
            </Button>
          </>
        }
      >
        <form
          id="workspace-settings-form"
          className="space-y-4"
          onSubmit={handleRenameWorkspace}
        >
          <div className="space-y-1.5">
            <Label htmlFor="workspace-name">Name</Label>
            <Input
              id="workspace-name"
              required
              maxLength={100}
              value={workspaceName}
              onChange={(event) => setWorkspaceName(event.target.value)}
            />
          </div>
          {settingsError ? <ErrorText>{settingsError}</ErrorText> : null}
          {isOwner ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-3">
              <p className="text-sm font-semibold text-red-800">Danger zone</p>
              <p className="mt-1 text-sm text-red-700">
                Deleting this workspace removes all of its projects and
                memberships.
              </p>
              <Button
                variant="danger"
                size="sm"
                className="mt-3"
                onClick={() => {
                  setSettingsOpen(false);
                  setDeleteWorkspaceError(null);
                  setDeleteWorkspaceOpen(true);
                }}
              >
                Delete workspace
              </Button>
            </div>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={deleteWorkspaceOpen}
        title="Delete workspace"
        onClose={() => setDeleteWorkspaceOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteWorkspaceOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={deletingWorkspace}
              onClick={() => {
                void handleDeleteWorkspace();
              }}
            >
              {deletingWorkspace ? "Deleting..." : "Delete workspace"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-zinc-600">
          Delete{" "}
          <span className="font-medium text-zinc-900">{workspace?.name}</span>?
          This removes all projects and memberships and cannot be undone.
        </p>
        {deleteWorkspaceError ? (
          <div className="mt-2">
            <ErrorText>{deleteWorkspaceError}</ErrorText>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
