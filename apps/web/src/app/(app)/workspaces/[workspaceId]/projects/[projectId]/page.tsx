"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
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
  Textarea,
} from "@/components/ui";
import {
  ApiError,
  activityApi,
  commentsApi,
  issuesApi,
  projectsApi,
  workspacesApi,
} from "@/lib/api";
import { describeActivity } from "@/lib/activity";
import { useAuth } from "@/lib/auth-context";
import { formatDate, formatDateTime } from "@/lib/format";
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
  Activity,
  Comment,
  Issue,
  IssuePriority,
  IssueStatus,
  IssueType,
  Project,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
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
  const linkedIssueId = searchParams.get("issue");
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();

  const [project, setProject] = useState<Project | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [role, setRole] = useState<WorkspaceRole | null>(null);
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
  const [createTitle, setCreateTitle] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [createStatus, setCreateStatus] = useState<IssueStatus>("BACKLOG");
  const [createPriority, setCreatePriority] = useState<IssuePriority>("MEDIUM");
  const [createType, setCreateType] = useState<IssueType>("TASK");
  const [createAssignee, setCreateAssignee] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Issue | null>(null);
  const [linkedIssueLoading, setLinkedIssueLoading] = useState(false);
  const [linkedIssueError, setLinkedIssueError] = useState<string | null>(null);
  const [linkedIssueRetry, setLinkedIssueRetry] = useState(0);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState<IssueStatus>("BACKLOG");
  const [editPriority, setEditPriority] = useState<IssuePriority>("MEDIUM");
  const [editType, setEditType] = useState<IssueType>("TASK");
  const [editAssignee, setEditAssignee] = useState("");
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const selectedId = selected?.id ?? null;
  const selectedIdRef = useRef<string | null>(null);

  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentsReloadKey, setCommentsReloadKey] = useState(0);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentFormError, setCommentFormError] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentBody, setEditingCommentBody] = useState("");
  const [commentEditSaving, setCommentEditSaving] = useState(false);
  const [commentActionError, setCommentActionError] = useState<string | null>(
    null,
  );

  const [activities, setActivities] = useState<Activity[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);
  const [activitiesReloadKey, setActivitiesReloadKey] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<Issue | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      projectsApi.get(workspaceId, projectId),
      workspacesApi.get(workspaceId),
      workspacesApi.listMembers(workspaceId),
      workspacesApi.list(),
    ])
      .then(([projectData, workspaceData, memberList, allWorkspaces]) => {
        if (!active) return;
        setProject(projectData);
        setWorkspace(workspaceData);
        setMembers(memberList);
        setRole(
          allWorkspaces.find((item) => item.id === workspaceId)?.role ?? null,
        );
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

    socket.on(
      "comment:created",
      (payload: { projectId: string; issueId: string; comment: Comment }) => {
        if (payload.projectId !== projectId) return;
        if (selectedIdRef.current !== payload.issueId) return;
        setComments((items) =>
          items.some((item) => item.id === payload.comment.id)
            ? items.map((item) =>
                item.id === payload.comment.id ? payload.comment : item,
              )
            : [...items, payload.comment],
        );
      },
    );

    socket.on(
      "comment:updated",
      (payload: { projectId: string; issueId: string; comment: Comment }) => {
        if (payload.projectId !== projectId) return;
        if (selectedIdRef.current !== payload.issueId) return;
        setComments((items) =>
          items.map((item) =>
            item.id === payload.comment.id ? payload.comment : item,
          ),
        );
      },
    );

    socket.on(
      "comment:deleted",
      (payload: { projectId: string; issueId: string; commentId: string }) => {
        if (payload.projectId !== projectId) return;
        if (selectedIdRef.current !== payload.issueId) return;
        setComments((items) =>
          items.filter((item) => item.id !== payload.commentId),
        );
      },
    );

    socket.on(
      "activity:created",
      (payload: { projectId: string; activity: Activity }) => {
        if (payload.projectId !== projectId) return;
        if (selectedIdRef.current !== payload.activity.issueId) return;
        setActivities((items) =>
          items.some((item) => item.id === payload.activity.id)
            ? items
            : [payload.activity, ...items],
        );
      },
    );

    socket.connect();

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [workspaceId, projectId]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;

    commentsApi
      .list(workspaceId, projectId, selectedId)
      .then((result) => {
        if (!active) return;
        setComments(result.items);
        setCommentsError(null);
      })
      .catch((err) => {
        if (active) {
          setCommentsError(
            err instanceof ApiError ? err.message : "Failed to load comments",
          );
        }
      })
      .finally(() => {
        if (active) setCommentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspaceId, projectId, selectedId, commentsReloadKey]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;

    activityApi
      .list(workspaceId, projectId, { issueId: selectedId })
      .then((result) => {
        if (!active) return;
        setActivities(result.items);
        setActivitiesError(null);
      })
      .catch((err) => {
        if (active) {
          setActivitiesError(
            err instanceof ApiError ? err.message : "Failed to load activity",
          );
        }
      })
      .finally(() => {
        if (active) setActivitiesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspaceId, projectId, selectedId, activitiesReloadKey]);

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
    setCreateTitle("");
    setCreateDescription("");
    setCreateStatus("BACKLOG");
    setCreatePriority("MEDIUM");
    setCreateType("TASK");
    setCreateAssignee("");
    setCreateError(null);
    setCreateOpen(true);
  }

  async function handleCreateIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = createTitle.trim();

    if (!title) {
      setCreateError("Title is required");
      return;
    }

    setCreating(true);
    setCreateError(null);

    try {
      await issuesApi.create(workspaceId, projectId, {
        title,
        description: createDescription.trim() || undefined,
        status: createStatus,
        priority: createPriority,
        type: createType,
        assigneeId: createAssignee || undefined,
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

  const openIssue = useCallback((issue: Issue) => {
    setSelected(issue);
    setEditTitle(issue.title);
    setEditDescription(issue.description ?? "");
    setEditStatus(issue.status);
    setEditPriority(issue.priority);
    setEditType(issue.type);
    setEditAssignee(issue.assigneeId ?? "");
    setEditError(null);
    setComments([]);
    setCommentsLoading(true);
    setCommentsError(null);
    setCommentDraft("");
    setCommentFormError(null);
    setEditingCommentId(null);
    setCommentActionError(null);
    setActivities([]);
    setActivitiesLoading(true);
    setActivitiesError(null);
  }, []);

  function closeIssue() {
    setSelected(null);
    if (linkedIssueId) {
      const query = new URLSearchParams(searchParams.toString());
      query.delete("issue");
      const remainingQuery = query.toString();
      router.replace(`${pathname}${remainingQuery ? `?${remainingQuery}` : ""}`, { scroll: false });
    }
  }

  useEffect(() => {
    let active = true;
    async function loadLinkedIssue() {
      setSelected(null);
      setLinkedIssueError(null);
      setLinkedIssueLoading(Boolean(linkedIssueId));
      if (!linkedIssueId) return;
      try {
        const issue = await issuesApi.get(workspaceId, projectId, linkedIssueId);
        if (active) openIssue(issue);
      } catch {
        if (active) {
          setLinkedIssueError("Unable to open this ticket. It may have been deleted, you may no longer have access, or the connection may be unavailable.");
        }
      } finally {
        if (active) setLinkedIssueLoading(false);
      }
    }
    void loadLinkedIssue();
    return () => { active = false; };
  }, [workspaceId, projectId, linkedIssueId, linkedIssueRetry, openIssue]);

  function upsertComment(comment: Comment) {
    setComments((items) =>
      items.some((item) => item.id === comment.id)
        ? items.map((item) => (item.id === comment.id ? comment : item))
        : [...items, comment],
    );
  }

  function startEditComment(comment: Comment) {
    setEditingCommentId(comment.id);
    setEditingCommentBody(comment.body);
    setCommentActionError(null);
  }

  function cancelEditComment() {
    setEditingCommentId(null);
    setEditingCommentBody("");
    setCommentActionError(null);
  }

  function retryComments() {
    setCommentsLoading(true);
    setCommentsError(null);
    setCommentsReloadKey((value) => value + 1);
  }

  function retryActivities() {
    setActivitiesLoading(true);
    setActivitiesError(null);
    setActivitiesReloadKey((value) => value + 1);
  }

  async function handleCreateComment() {
    if (!selected) return;

    const body = commentDraft.trim();
    if (!body) return;

    setCommentSubmitting(true);
    setCommentFormError(null);

    try {
      const comment = await commentsApi.create(
        workspaceId,
        projectId,
        selected.id,
        { body },
      );
      upsertComment(comment);
      setCommentDraft("");
    } catch (err) {
      setCommentFormError(
        err instanceof ApiError ? err.message : "Failed to post comment",
      );
    } finally {
      setCommentSubmitting(false);
    }
  }

  async function handleUpdateComment(comment: Comment) {
    if (!selected) return;

    const body = editingCommentBody.trim();
    if (!body) {
      setCommentActionError("Comment cannot be empty");
      return;
    }

    setCommentEditSaving(true);
    setCommentActionError(null);

    try {
      const updated = await commentsApi.update(
        workspaceId,
        projectId,
        selected.id,
        comment.id,
        { body },
      );
      upsertComment(updated);
      setEditingCommentId(null);
    } catch (err) {
      setCommentActionError(
        err instanceof ApiError ? err.message : "Failed to update comment",
      );
    } finally {
      setCommentEditSaving(false);
    }
  }

  async function handleDeleteComment(comment: Comment) {
    if (!selected) return;
    if (!window.confirm("Delete this comment?")) return;

    setCommentActionError(null);

    try {
      await commentsApi.remove(workspaceId, projectId, selected.id, comment.id);
      setComments((items) => items.filter((item) => item.id !== comment.id));
    } catch (err) {
      setCommentActionError(
        err instanceof ApiError ? err.message : "Failed to delete comment",
      );
    }
  }

  async function handleUpdateIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;

    const title = editTitle.trim();
    if (!title) {
      setEditError("Title is required");
      return;
    }

    setSaving(true);
    setEditError(null);

    try {
      await issuesApi.update(workspaceId, projectId, selected.id, {
        title,
        description: editDescription.trim(),
        status: editStatus,
        priority: editPriority,
        type: editType,
        assigneeId: editAssignee || null,
      });
      closeIssue();
      refreshIssues();
    } catch (err) {
      setEditError(
        err instanceof ApiError ? err.message : "Failed to update issue",
      );
    } finally {
      setSaving(false);
    }
  }

  function openDelete(issue: Issue) {
    setDeleteTarget(issue);
    setDeleteError(null);
  }

  async function handleDeleteIssue() {
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      await issuesApi.remove(workspaceId, projectId, deleteTarget.id);
      setDeleteTarget(null);
      if (issues.length === 1 && skip > 0) {
        setSkip(Math.max(0, skip - PAGE_SIZE));
      }
      refreshIssues();
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Failed to delete issue",
      );
    } finally {
      setDeleting(false);
    }
  }

  const canDelete = role === "OWNER" || role === "ADMIN";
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

      {linkedIssueLoading ? <Spinner label="Opening ticket..." /> : null}
      {linkedIssueError ? (
        <Card className="space-y-3 p-5">
          <ErrorText>{linkedIssueError}</ErrorText>
          <Button variant="secondary" size="sm" onClick={() => setLinkedIssueRetry((value) => value + 1)}>
            Retry ticket
          </Button>
        </Card>
      ) : null}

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
                            <button
                              type="button"
                              onClick={() => openIssue(issue)}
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
                            </button>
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
                    <button
                      type="button"
                      onClick={() => openIssue(issue)}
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
                    </button>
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
          <div className="space-y-1.5">
            <Label htmlFor="create-title">Title</Label>
            <Input
              id="create-title"
              required
              maxLength={200}
              placeholder="Short summary"
              value={createTitle}
              onChange={(event) => setCreateTitle(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="create-description">Description (optional)</Label>
            <Textarea
              id="create-description"
              rows={4}
              maxLength={5000}
              placeholder="Add details, steps to reproduce, or acceptance criteria"
              value={createDescription}
              onChange={(event) => setCreateDescription(event.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-status">Status</Label>
              <Select
                id="create-status"
                className="w-full"
                value={createStatus}
                onChange={(event) =>
                  setCreateStatus(event.target.value as IssueStatus)
                }
              >
                {ISSUE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {issueStatusLabels[status]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-priority">Priority</Label>
              <Select
                id="create-priority"
                className="w-full"
                value={createPriority}
                onChange={(event) =>
                  setCreatePriority(event.target.value as IssuePriority)
                }
              >
                {ISSUE_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {issuePriorityLabels[priority]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-type">Type</Label>
              <Select
                id="create-type"
                className="w-full"
                value={createType}
                onChange={(event) =>
                  setCreateType(event.target.value as IssueType)
                }
              >
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {issueTypeLabels[type]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-assignee">Assignee</Label>
              <Select
                id="create-assignee"
                className="w-full"
                value={createAssignee}
                onChange={(event) => setCreateAssignee(event.target.value)}
              >
                <option value="">Unassigned</option>
                {members.map((member) => (
                  <option key={member.user.id} value={member.user.id}>
                    {member.user.email}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          {createError ? <ErrorText>{createError}</ErrorText> : null}
        </form>
      </Modal>

      <Modal
        open={selected !== null}
        title={
          selected ? `Issue ${projectKey}-${selected.number}` : "Issue details"
        }
        onClose={closeIssue}
        footer={
          <>
            {canDelete && selected ? (
              <Button
                variant="danger"
                size="sm"
                className="mr-auto"
                onClick={() => {
                  const target = selected;
                  closeIssue();
                  openDelete(target);
                }}
              >
                Delete
              </Button>
            ) : null}
            <Button variant="secondary" onClick={closeIssue}>
              Cancel
            </Button>
            <Button type="submit" form="edit-issue-form" disabled={saving}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </>
        }
      >
        {selected ? (
          <div className="space-y-6">
            <form
              id="edit-issue-form"
              className="space-y-4"
              onSubmit={handleUpdateIssue}
            >
              <p className="text-xs text-zinc-400">
                Reported by {selected.reporter.email} · Created{" "}
                {formatDate(selected.createdAt)}
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  required
                  maxLength={200}
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  rows={5}
                  maxLength={5000}
                  value={editDescription}
                  onChange={(event) => setEditDescription(event.target.value)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-status">Status</Label>
                  <Select
                    id="edit-status"
                    className="w-full"
                    value={editStatus}
                    onChange={(event) =>
                      setEditStatus(event.target.value as IssueStatus)
                    }
                  >
                    {ISSUE_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {issueStatusLabels[status]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-priority">Priority</Label>
                  <Select
                    id="edit-priority"
                    className="w-full"
                    value={editPriority}
                    onChange={(event) =>
                      setEditPriority(event.target.value as IssuePriority)
                    }
                  >
                    {ISSUE_PRIORITIES.map((priority) => (
                      <option key={priority} value={priority}>
                        {issuePriorityLabels[priority]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-type">Type</Label>
                  <Select
                    id="edit-type"
                    className="w-full"
                    value={editType}
                    onChange={(event) =>
                      setEditType(event.target.value as IssueType)
                    }
                  >
                    {ISSUE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {issueTypeLabels[type]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-assignee">Assignee</Label>
                  <Select
                    id="edit-assignee"
                    className="w-full"
                    value={editAssignee}
                    onChange={(event) => setEditAssignee(event.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {members.map((member) => (
                      <option key={member.user.id} value={member.user.id}>
                        {member.user.email}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              {editError ? <ErrorText>{editError}</ErrorText> : null}
            </form>

            <div className="space-y-3 border-t border-zinc-200 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900">
                  Comments
                </h3>
                <span className="text-xs text-zinc-400">{comments.length}</span>
              </div>

              {commentsLoading ? (
                <p className="text-xs text-zinc-400">Loading comments...</p>
              ) : commentsError ? (
                <div className="space-y-2">
                  <ErrorText>{commentsError}</ErrorText>
                  <Button variant="secondary" size="sm" onClick={retryComments}>
                    Try again
                  </Button>
                </div>
              ) : comments.length === 0 ? (
                <p className="text-xs text-zinc-400">No comments yet.</p>
              ) : (
                <ul className="space-y-3">
                  {comments.map((comment) => {
                    const isAuthor = user?.id === comment.authorId;
                    const canRemove = isAuthor || canDelete;

                    return (
                      <li
                        key={comment.id}
                        className="rounded-md border border-zinc-200 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-zinc-700">
                            {comment.author.email}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {formatDate(comment.createdAt)}
                          </span>
                        </div>
                        {editingCommentId === comment.id ? (
                          <div className="mt-2 space-y-2">
                            <Textarea
                              rows={3}
                              maxLength={5000}
                              value={editingCommentBody}
                              onChange={(event) =>
                                setEditingCommentBody(event.target.value)
                              }
                            />
                            {commentActionError ? (
                              <ErrorText>{commentActionError}</ErrorText>
                            ) : null}
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                disabled={commentEditSaving}
                                onClick={() => {
                                  void handleUpdateComment(comment);
                                }}
                              >
                                {commentEditSaving ? "Saving..." : "Save"}
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={cancelEditComment}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="mt-1 whitespace-pre-line text-sm text-zinc-700">
                              {comment.body}
                            </p>
                            {isAuthor || canRemove ? (
                              <div className="mt-2 flex items-center gap-3">
                                {isAuthor ? (
                                  <button
                                    type="button"
                                    className="text-xs font-medium text-zinc-500 transition hover:text-zinc-900"
                                    onClick={() => startEditComment(comment)}
                                  >
                                    Edit
                                  </button>
                                ) : null}
                                {canRemove ? (
                                  <button
                                    type="button"
                                    className="text-xs font-medium text-red-600 transition hover:text-red-700"
                                    onClick={() => {
                                      void handleDeleteComment(comment);
                                    }}
                                  >
                                    Delete
                                  </button>
                                ) : null}
                              </div>
                            ) : null}
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {commentActionError && editingCommentId === null ? (
                <ErrorText>{commentActionError}</ErrorText>
              ) : null}

              <div className="space-y-2">
                <Textarea
                  rows={3}
                  maxLength={5000}
                  placeholder="Write a comment..."
                  value={commentDraft}
                  onChange={(event) => setCommentDraft(event.target.value)}
                />
                {commentFormError ? (
                  <ErrorText>{commentFormError}</ErrorText>
                ) : null}
                <Button
                  size="sm"
                  disabled={commentSubmitting || !commentDraft.trim()}
                  onClick={() => {
                    void handleCreateComment();
                  }}
                >
                  {commentSubmitting ? "Posting..." : "Comment"}
                </Button>
              </div>
            </div>

            <div className="space-y-3 border-t border-zinc-200 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900">
                  Activity
                </h3>
                <span className="text-xs text-zinc-400">
                  {activities.length}
                </span>
              </div>

              {activitiesLoading ? (
                <p className="text-xs text-zinc-400">Loading activity...</p>
              ) : activitiesError ? (
                <div className="space-y-2">
                  <ErrorText>{activitiesError}</ErrorText>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={retryActivities}
                  >
                    Try again
                  </Button>
                </div>
              ) : activities.length === 0 ? (
                <p className="text-xs text-zinc-400">No activity yet.</p>
              ) : (
                <ul className="space-y-2">
                  {activities.map((activity) => (
                    <li
                      key={activity.id}
                      className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs"
                    >
                      <span className="font-medium text-zinc-700">
                        {activity.actor.email}
                      </span>
                      <span className="text-zinc-600">
                        {describeActivity(activity)}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        {formatDateTime(activity.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={deleteTarget !== null}
        title="Delete issue"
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
                void handleDeleteIssue();
              }}
            >
              {deleting ? "Deleting..." : "Delete issue"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-zinc-600">
          Delete{" "}
          <span className="font-medium text-zinc-900">
            {projectKey}-{deleteTarget?.number} {deleteTarget?.title}
          </span>
          ? This action cannot be undone.
        </p>
        {deleteError ? (
          <div className="mt-2">
            <ErrorText>{deleteError}</ErrorText>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
