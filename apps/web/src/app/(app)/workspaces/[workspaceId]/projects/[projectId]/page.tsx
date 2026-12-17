"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorText,
  Input,
  Label,
  Modal,
  Select,
  Spinner,
} from "@/components/ui";
import {
  ApiError,
  issuesApi,
  projectsApi,
  workspacesApi,
} from "@/lib/api";
import { emptyIssueDraft, IssueFormFields } from "@/components/issue-form-fields";
import { IssuePreviewLink } from "@/components/issue-preview-link";
import { issueHref } from "@/lib/issue-href";
import { formatDate } from "@/lib/format";
import { createProjectSocket } from "@/lib/realtime";
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  ISSUE_TYPES,
  issuePriorityLabels,
  issuePriorityTones,
  issueStatusLabels,
  issueStatusTones,
  issueTypeLabels,
  issueTypeTones,
} from "@/lib/issues";
import type {
  Issue,
  IssuePriority,
  IssueStatus,
  IssueType,
  Project,
  Workspace,
  WorkspaceMember,
} from "@/lib/types";

const PAGE_SIZE = 20;
const BOARD_LIMIT = 100;

type ProjectView = "list" | "board";
type LiveStatus = "connecting" | "live" | "offline";

type AppliedFilters = {
  status?: IssueStatus;
  priority?: IssuePriority;
  type?: IssueType;
  assigneeId?: string;
  q?: string;
};

export default function ProjectIssuesPage() {
  const params = useParams<{ workspaceId: string; projectId: string }>();
  const workspaceId = params.workspaceId;
  const projectId = params.projectId;
  const searchParams = useSearchParams();
  const legacyQuery = searchParams.toString();
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaReloadKey, setMetaReloadKey] = useState(0);

  const [issues, setIssues] = useState<Issue[]>([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [issuesError, setIssuesError] = useState<string | null>(null);
  const [issuesReloadKey, setIssuesReloadKey] = useState(0);
  const [applied, setApplied] = useState<AppliedFilters>({});

  const [view, setView] = useState<ProjectView>("list");
  const [liveStatus, setLiveStatus] = useState<LiveStatus>("connecting");
  const [draggedIssueId, setDraggedIssueId] = useState<string | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);

  const [filterStatus, setFilterStatus] = useState<"" | IssueStatus>("");
  const [filterPriority, setFilterPriority] = useState<"" | IssuePriority>("");
  const [filterType, setFilterType] = useState<"" | IssueType>("");
  const [filterAssignee, setFilterAssignee] = useState("");
  const [filterQuery, setFilterQuery] = useState("");
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState(emptyIssueDraft);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      projectsApi.get(workspaceId, projectId),
      workspacesApi.get(workspaceId),
      workspacesApi.listMembers(workspaceId),
    ])
      .then(([projectData, workspaceData, memberList]) => {
        if (!active) return;
        setProject(projectData);
        setWorkspace(workspaceData);
        setMembers(memberList);
      })
      .catch((err) => {
        if (active) {
          setMetaError(
            err instanceof ApiError ? err.message : "Failed to load project",
          );
        }
      })
      .finally(() => {
        if (active) setMetaLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspaceId, projectId, metaReloadKey]);

  useEffect(() => {
    let active = true;

    issuesApi
      .list(workspaceId, projectId, {
        status: applied.status,
        priority: applied.priority,
        type: applied.type,
        assigneeId: applied.assigneeId,
        q: applied.q,
        take: view === "board" ? BOARD_LIMIT : PAGE_SIZE,
        skip: view === "board" ? 0 : skip,
      })
      .then((result) => {
        if (!active) return;
        setIssues(result.items);
        setTotal(result.total);
        setIssuesError(null);
      })
      .catch((err) => {
        if (active) {
          setIssuesError(
            err instanceof ApiError ? err.message : "Failed to load issues",
          );
        }
      })
      .finally(() => {
        if (active) setIssuesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    workspaceId,
    projectId,
    issuesReloadKey,
    skip,
    applied.status,
    applied.priority,
    applied.type,
    applied.assigneeId,
    applied.q,
    view,
  ]);

  useEffect(() => {
    const socket = createProjectSocket();

    socket.on("connect", () => {
      setLiveStatus("live");
      socket.emit("project:join", { workspaceId, projectId });
    });

    socket.on("disconnect", () => {
      setLiveStatus("offline");
    });

    socket.on("connect_error", () => {
      setLiveStatus("offline");
    });

    socket.on("issue:created", (payload: { projectId: string }) => {
      if (payload.projectId === projectId) {
        setIssuesReloadKey((value) => value + 1);
      }
    });

    socket.on(
      "issue:updated",
      (payload: { projectId: string; issue: Issue }) => {
        if (payload.projectId !== projectId) return;
        setIssues((items) =>
          items.map((item) =>
            item.id === payload.issue.id ? payload.issue : item,
          ),
        );
      },
    );

    socket.on(
      "issue:deleted",
      (payload: { projectId: string; issueId: string }) => {
        if (payload.projectId !== projectId) return;
        setIssues((items) =>
          items.filter((item) => item.id !== payload.issueId),
        );
        setTotal((value) => Math.max(0, value - 1));
      },
    );

    socket.connect();

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [workspaceId, projectId]);

  useEffect(() => {
    const query = new URLSearchParams(legacyQuery);
    const linkedIssueId = query.get("issue");
    if (!linkedIssueId) return;
    query.delete("issue");
    const remainingQuery = query.toString();
    router.replace(`${issueHref(workspaceId, projectId, linkedIssueId)}${remainingQuery ? `?${remainingQuery}` : ""}`);
  }, [workspaceId, projectId, legacyQuery, router]);

  function refreshIssues() {
    setIssuesLoading(true);
    setIssuesReloadKey((value) => value + 1);
  }

  function handleApplyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApplied({
      status: filterStatus || undefined,
      priority: filterPriority || undefined,
      type: filterType || undefined,
      assigneeId: filterAssignee || undefined,
      q: filterQuery.trim() || undefined,
    });
    setSkip(0);
    refreshIssues();
  }

  function handleResetFilters() {
    setFilterStatus("");
    setFilterPriority("");
    setFilterType("");
    setFilterAssignee("");
    setFilterQuery("");
    setApplied({});
    setSkip(0);
    refreshIssues();
  }

  function goToPage(nextSkip: number) {
    setIssuesLoading(true);
    setSkip(nextSkip);
  }

  function switchView(next: ProjectView) {
    if (next === view) return;
    setIssuesLoading(true);
    setSkip(0);
    setBoardError(null);
    setView(next);
  }

  async function moveIssue(issue: Issue, status: IssueStatus) {
    if (issue.status === status) return;

    const previousStatus = issue.status;
    setBoardError(null);
    setIssues((items) =>
      items.map((item) => (item.id === issue.id ? { ...item, status } : item)),
    );

    try {
      const updated = await issuesApi.update(workspaceId, projectId, issue.id, {
        status,
      });
      setIssues((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      setIssues((items) =>
        items.map((item) =>
          item.id === issue.id ? { ...item, status: previousStatus } : item,
        ),
      );
      setBoardError(
        err instanceof ApiError ? err.message : "Failed to move issue",
      );
    }
  }

  function handleDrop(status: IssueStatus) {
    const issue = issues.find((item) => item.id === draggedIssueId);
    setDraggedIssueId(null);
    if (issue) {
      void moveIssue(issue, status);
    }
  }

  function openCreate() {
    setCreateDraft(emptyIssueDraft);
    setCreateError(null);
    setCreateOpen(true);
  }

  async function handleCreateIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = createDraft.title.trim();

    if (!title) {
      setCreateError("Title is required");
      return;
    }

    setCreating(true);
    setCreateError(null);

    try {
      await issuesApi.create(workspaceId, projectId, {
        title,
        description: createDraft.descriptionDoc ? undefined : createDraft.description.trim() || undefined,
        descriptionDoc: createDraft.descriptionDoc ?? undefined,
        status: createDraft.status,
        priority: createDraft.priority,
        type: createDraft.type,
        assigneeId: createDraft.assigneeId || undefined,
      });
      setCreateOpen(false);
      refreshIssues();
    } catch (err) {
      setCreateError(
        err instanceof ApiError ? err.message : "Failed to create issue",
      );
    } finally {
      setCreating(false);
    }
  }

  const activeFilterCount = [
    applied.status,
    applied.priority,
    applied.type,
    applied.assigneeId,
  ].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0 || Boolean(applied.q);
  const projectKey = project?.key ?? "";

  return (
    <div className="space-y-6">
      <Link
        href={`/workspaces/${workspaceId}`}
        className="inline-flex items-center text-sm text-zinc-500 transition hover:text-zinc-800"
      >
        Back to workspace
      </Link>

      {metaLoading ? (
        <Spinner label="Loading project..." />
      ) : metaError ? (
        <Card className="flex flex-col items-start gap-3 p-5">
          <ErrorText>{metaError}</ErrorText>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setMetaLoading(true);
                setMetaError(null);
                setMetaReloadKey((value) => value + 1);
              }}
            >
              Try again
            </Button>
            <Link href={`/workspaces/${workspaceId}`}>
              <Button variant="ghost" size="sm">
                Back to workspace
              </Button>
            </Link>
          </div>
        </Card>
      ) : project ? (
        <>
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Badge tone="blue">{project.key}</Badge>
                  <h1 className="truncate text-2xl font-semibold tracking-tight">
                    {project.name}
                  </h1>
                </div>
                <p className="mt-2 max-w-2xl whitespace-pre-line text-sm text-zinc-600">
                  {project.description || "No description"}
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span>
                    {total} issue{total === 1 ? "" : "s"}
                    {workspace ? ` · ${workspace.name}` : ""}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5"
                    title={
                      liveStatus === "live"
                        ? "Real-time updates connected"
                        : "Real-time updates unavailable"
                    }
                  >
                    <span
                      className={
                        liveStatus === "live"
                          ? "h-2 w-2 rounded-full bg-green-500"
                          : liveStatus === "connecting"
                            ? "h-2 w-2 rounded-full bg-amber-400"
                            : "h-2 w-2 rounded-full bg-zinc-300"
                      }
                    />
                    {liveStatus === "live"
                      ? "Live"
                      : liveStatus === "connecting"
                        ? "Connecting"
                        : "Offline"}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-md border border-zinc-300 bg-white p-0.5">
                  <Button
                    size="sm"
                    variant={view === "list" ? "secondary" : "ghost"}
                    aria-pressed={view === "list"}
                    onClick={() => switchView("list")}
                  >
                    List
                  </Button>
                  <Button
                    size="sm"
                    variant={view === "board" ? "secondary" : "ghost"}
                    aria-pressed={view === "board"}
                    onClick={() => switchView("board")}
                  >
                    Board
                  </Button>
                </div>
                <Button onClick={openCreate}>New issue</Button>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <form className="space-y-3" onSubmit={handleApplyFilters}>
              <div className="grid gap-3 xl:grid-cols-[minmax(12rem,1.5fr)_minmax(0,4fr)]">
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Label htmlFor="filter-query">Search title</Label>
                    <Input
                      id="filter-query"
                      maxLength={100}
                      placeholder="Search issues..."
                      value={filterQuery}
                      onChange={(event) => setFilterQuery(event.target.value)}
                    />
                  </div>
                  <Button
                    variant="secondary"
                    className="sm:hidden"
                    aria-expanded={filtersExpanded}
                    aria-controls="issue-filter-fields"
                    onClick={() => setFiltersExpanded((expanded) => !expanded)}
                  >
                    Filters{activeFilterCount > 0 && ` (${activeFilterCount})`}
                  </Button>
                </div>
                <div
                  id="issue-filter-fields"
                  className={`${filtersExpanded ? "grid" : "hidden"} gap-3 sm:grid sm:grid-cols-2 xl:grid-cols-4`}
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-status">Status</Label>
                    <Select
                      id="filter-status"
                      className="w-full"
                      value={filterStatus}
                      onChange={(event) =>
                        setFilterStatus(event.target.value as "" | IssueStatus)
                      }
                    >
                      <option value="">All statuses</option>
                      {ISSUE_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {issueStatusLabels[status]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-priority">Priority</Label>
                    <Select
                      id="filter-priority"
                      className="w-full"
                      value={filterPriority}
                      onChange={(event) =>
                        setFilterPriority(
                          event.target.value as "" | IssuePriority,
                        )
                      }
                    >
                      <option value="">All priorities</option>
                      {ISSUE_PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {issuePriorityLabels[priority]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-type">Type</Label>
                    <Select
                      id="filter-type"
                      className="w-full"
                      value={filterType}
                      onChange={(event) =>
                        setFilterType(event.target.value as "" | IssueType)
                      }
                    >
                      <option value="">All types</option>
                      {ISSUE_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {issueTypeLabels[type]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-assignee">Assignee</Label>
                    <Select
                      id="filter-assignee"
                      className="w-full"
                      value={filterAssignee}
                      onChange={(event) => setFilterAssignee(event.target.value)}
                    >
                      <option value="">All assignees</option>
                      {members.map((member) => (
                        <option key={member.user.id} value={member.user.id}>
                          {member.user.email}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                >
                  Reset
                </Button>
                <Button type="submit" size="sm">
                  Apply filters
                </Button>
              </div>
            </form>
          </Card>

          {issuesLoading ? (
            <Spinner
              label={
                view === "board" ? "Loading board..." : "Loading issues..."
              }
            />
          ) : issuesError ? (
            <Card className="flex flex-col items-start gap-3 p-5">
              <ErrorText>{issuesError}</ErrorText>
              <Button variant="secondary" size="sm" onClick={refreshIssues}>
                Try again
              </Button>
            </Card>
          ) : view === "board" ? (
            <>
              {boardError ? <ErrorText>{boardError}</ErrorText> : null}
              <div className="flex w-full min-w-0 gap-3 overflow-x-auto pb-2">
                {ISSUE_STATUSES.map((status) => {
                  const columnIssues = issues.filter(
                    (issue) => issue.status === status,
                  );

                  return (
                    <section
                      key={status}
                      aria-label={issueStatusLabels[status]}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        handleDrop(status);
                      }}
                      className="flex min-h-72 min-w-64 flex-1 basis-64 flex-col rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 xl:min-w-48 xl:basis-48"
                    >
                      <div className="flex items-center gap-2 px-1 pb-2 pt-1">
                        <h2 className="text-sm font-semibold tracking-tight text-zinc-800">
                          {issueStatusLabels[status]}
                        </h2>
                        <span className="rounded-full bg-zinc-200 px-2 text-xs font-medium tabular-nums text-zinc-600">
                          {columnIssues.length}
                        </span>
                      </div>
                      <ul className="mt-1 flex-1 space-y-2">
                        {columnIssues.map((issue) => (
                          <li
                            key={issue.id}
                            draggable
                            onDragStart={(event) => {
                              setDraggedIssueId(issue.id);
                              event.dataTransfer.setData(
                                "text/plain",
                                issue.id,
                              );
                              event.dataTransfer.effectAllowed = "move";
                            }}
                            onDragEnd={() => setDraggedIssueId(null)}
                          >
                            <IssuePreviewLink
                              href={issueHref(workspaceId, projectId, issue.id)}
                              issue={issue}
                              draggable={false}
                              className={`block w-full cursor-grab rounded-xl border border-zinc-200 bg-white p-3 text-left transition hover:border-indigo-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-indigo-600 active:cursor-grabbing ${
                                draggedIssueId === issue.id ? "opacity-50" : ""
                              }`}
                            >
                              <span className="font-mono text-[11px] text-zinc-500">
                                {projectKey}-{issue.number}
                              </span>
                              <span className="mt-1 block wrap-anywhere text-sm font-semibold text-zinc-900">
                                {issue.title}
                              </span>
                              <span className="mt-2 flex flex-wrap gap-1">
                                <Badge tone={issueTypeTones[issue.type]}>
                                  {issueTypeLabels[issue.type]}
                                </Badge>
                                <Badge
                                  tone={issuePriorityTones[issue.priority]}
                                >
                                  {issuePriorityLabels[issue.priority]}
                                </Badge>
                              </span>
                              <span className="mt-3 block truncate border-t border-zinc-100 pt-2 text-xs text-zinc-500">
                                {issue.assignee?.email ?? "Unassigned"}
                              </span>
                            </IssuePreviewLink>
                          </li>
                        ))}
                        {columnIssues.length === 0 ? (
                          <li className="rounded-md border border-dashed border-zinc-300 px-2 py-6 text-center text-xs text-zinc-400">
                            No issues
                          </li>
                        ) : null}
                      </ul>
                    </section>
                  );
                })}
              </div>
              {total > issues.length ? (
                <p className="text-sm text-zinc-500">
                  Showing the first {issues.length} of {total} issues. Narrow
                  the filters to see more.
                </p>
              ) : null}
            </>
          ) : issues.length === 0 ? (
            <EmptyState
              title={
                hasFilters ? "No issues match these filters" : "No issues yet"
              }
              description={
                hasFilters
                  ? "Adjust or reset the filters to see more issues."
                  : "Create the first issue to start tracking work."
              }
              action={
                hasFilters ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleResetFilters}
                  >
                    Reset filters
                  </Button>
                ) : (
                  <Button size="sm" onClick={openCreate}>
                    Create issue
                  </Button>
                )
              }
            />
          ) : (
            <Card>
              <ul className="divide-y divide-zinc-200">
                {issues.map((issue) => (
                  <li key={issue.id}>
                    <IssuePreviewLink
                      href={issueHref(workspaceId, projectId, issue.id)}
                      issue={issue}
                      className="flex w-full flex-col gap-3 px-4 py-3 text-left transition hover:bg-zinc-50 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-zinc-500">
                            {projectKey}-{issue.number}
                          </span>
                          <span className="truncate text-sm font-medium text-zinc-900">
                            {issue.title}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">
                          {issue.assignee
                            ? `Assigned to ${issue.assignee.email}`
                            : "Unassigned"}{" "}
                          · Created {formatDate(issue.createdAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <Badge tone={issueTypeTones[issue.type]}>
                          {issueTypeLabels[issue.type]}
                        </Badge>
                        <Badge tone={issuePriorityTones[issue.priority]}>
                          {issuePriorityLabels[issue.priority]}
                        </Badge>
                        <Badge tone={issueStatusTones[issue.status]}>
                          {issueStatusLabels[issue.status]}
                        </Badge>
                      </div>
                    </IssuePreviewLink>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {view === "list" && total > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-500">
              <span>
                Showing {skip + 1}–{skip + issues.length} of {total}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={skip === 0 || issuesLoading}
                  onClick={() => goToPage(Math.max(0, skip - PAGE_SIZE))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={skip + issues.length >= total || issuesLoading}
                  onClick={() => goToPage(skip + PAGE_SIZE)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      <Modal
        open={createOpen}
        size="wide"
        title="New issue"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-issue-form" disabled={creating}>
              {creating ? "Creating..." : "Create issue"}
            </Button>
          </>
        }
      >
        <form
          id="create-issue-form"
          className="space-y-4"
          onSubmit={handleCreateIssue}
        >
          <IssueFormFields
            mode="create"
            draft={createDraft}
            onChange={setCreateDraft}
            members={members}
          />
          {createError ? <ErrorText>{createError}</ErrorText> : null}
        </form>
      </Modal>
    </div>
  );
}
