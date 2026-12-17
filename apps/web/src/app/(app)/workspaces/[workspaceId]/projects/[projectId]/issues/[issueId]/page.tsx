"use client";

import Link from "next/link";
import {
  DescriptionEditor,
  DescriptionPreview,
} from "@/components/description-editor";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  Button,
  buttonClass,
  Card,
  ErrorText,
  Modal,
  Spinner,
  Textarea,
} from "@/components/ui";
import {
  emptyIssueDraft,
  IssueFormFields,
} from "@/components/issue-form-fields";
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
import type {
  Activity,
  Comment,
  Issue,
  Project,
  WorkspaceMember,
  WorkspaceRole,
} from "@/lib/types";

export default function IssuePage() {
  const params = useParams<{
    workspaceId: string;
    projectId: string;
    issueId: string;
  }>();
  return (
    <IssueDetails
      key={JSON.stringify([
        params.workspaceId,
        params.projectId,
        params.issueId,
      ])}
      {...params}
    />
  );
}

function IssueDetails({
  workspaceId,
  projectId,
  issueId,
}: {
  workspaceId: string;
  projectId: string;
  issueId: string;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const projectHref = `/workspaces/${workspaceId}/projects/${projectId}`;
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [role, setRole] = useState<WorkspaceRole | null>(null);
  const [selected, setSelected] = useState<Issue | null>(null);
  const [linkedIssueLoading, setLinkedIssueLoading] = useState(true);
  const [linkedIssueError, setLinkedIssueError] = useState<string | null>(null);
  const [linkedIssueRetry, setLinkedIssueRetry] = useState(0);
  const [editDraft, setEditDraft] = useState(emptyIssueDraft);
  const [descriptionEdit, setDescriptionEdit] = useState<Pick<
    typeof emptyIssueDraft,
    "description" | "descriptionDoc"
  > | null>(null);
  const [descriptionSaving, setDescriptionSaving] = useState(false);
  const [descriptionSaved, setDescriptionSaved] = useState(false);
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const selectedId = selected?.id ?? null;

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
      issuesApi.get(workspaceId, projectId, issueId),
      projectsApi.get(workspaceId, projectId),
      workspacesApi.listMembers(workspaceId),
      workspacesApi.list(),
    ])
      .then(([issue, projectData, memberList, workspaces]) => {
        if (!active) return;
        setSelected(issue);
        setEditDraft({
          title: issue.title,
          description: issue.description ?? "",
          descriptionDoc: issue.descriptionDoc ?? null,
          status: issue.status,
          priority: issue.priority,
          type: issue.type,
          assigneeId: issue.assigneeId ?? "",
        });
        setProject(projectData);
        setMembers(memberList);
        setRole(
          workspaces.find((workspace) => workspace.id === workspaceId)?.role ??
            null,
        );
        setCommentsLoading(true);
        setActivitiesLoading(true);
      })
      .catch(() => {
        if (active)
          setLinkedIssueError(
            "Unable to open this ticket. It may have been deleted, you may no longer have access, or the connection may be unavailable.",
          );
      })
      .finally(() => {
        if (active) setLinkedIssueLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId, projectId, issueId, linkedIssueRetry]);

  useEffect(() => {
    const socket = createProjectSocket();
    socket.on("connect", () => {
      socket.emit("project:join", { workspaceId, projectId });
    });
    socket.on(
      "issue:deleted",
      (payload: { projectId: string; issueId: string }) => {
        if (payload.projectId !== projectId || payload.issueId !== issueId)
          return;
        setSelected(null);
        setDeleteTarget(null);
        setLinkedIssueError("This ticket was deleted.");
      },
    );
    socket.on(
      "comment:created",
      (payload: { projectId: string; issueId: string; comment: Comment }) => {
        if (payload.projectId !== projectId) return;
        if (issueId !== payload.issueId) return;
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
        if (issueId !== payload.issueId) return;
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
        if (issueId !== payload.issueId) return;
        setComments((items) =>
          items.filter((item) => item.id !== payload.commentId),
        );
      },
    );

    socket.on(
      "activity:created",
      (payload: { projectId: string; activity: Activity }) => {
        if (payload.projectId !== projectId) return;
        if (issueId !== payload.activity.issueId) return;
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
  }, [workspaceId, projectId, issueId]);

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

  function startDescriptionEdit() {
    if (!selected) return;
    setDescriptionError(null);
    setDescriptionSaved(false);
    setDescriptionEdit({
      description: selected.description ?? "",
      descriptionDoc: selected.descriptionDoc ?? null,
    });
  }

  async function saveDescription() {
    if (!selected || !descriptionEdit || saving || descriptionSaving) return;
    setDescriptionSaving(true);
    setDescriptionError(null);
    try {
      const updated = await issuesApi.update(
        workspaceId,
        projectId,
        selected.id,
        {
          description: descriptionEdit.descriptionDoc
            ? undefined
            : descriptionEdit.description.trim(),
          descriptionDoc: descriptionEdit.descriptionDoc ?? undefined,
        },
      );
      setSelected(updated);
      setDescriptionEdit(null);
      setDescriptionSaved(true);
    } catch (err) {
      setDescriptionError(
        err instanceof ApiError ? err.message : "Failed to save description",
      );
    } finally {
      setDescriptionSaving(false);
    }
  }

  async function handleUpdateIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || descriptionSaving || saving) return;

    const title = editDraft.title.trim();
    if (!title) {
      setEditError("Title is required");
      return;
    }

    setSaving(true);
    setSaved(false);
    setEditError(null);

    try {
      const updated = await issuesApi.update(
        workspaceId,
        projectId,
        selected.id,
        {
          title,
          status: editDraft.status,
          priority: editDraft.priority,
          type: editDraft.type,
          assigneeId: editDraft.assigneeId || null,
        },
      );
      setSelected(updated);
      setSaved(true);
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
      router.replace(projectHref);
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Failed to delete issue",
      );
    } finally {
      setDeleting(false);
    }
  }

  const canDelete = role === "OWNER" || role === "ADMIN";
  const projectKey = project?.key ?? "";

  return (
    <div className="space-y-6">
      <Link
        href={projectHref}
        className={buttonClass({
          variant: "ghost",
          size: "sm",
          className: "min-h-9",
        })}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m12 5-7 7 7 7M5 12h14" />
        </svg>
        Back to project
      </Link>

      {linkedIssueLoading ? (
        <Spinner label="Opening ticket..." />
      ) : linkedIssueError ? (
        <Card className="space-y-3 p-5">
          <ErrorText>{linkedIssueError}</ErrorText>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setLinkedIssueLoading(true);
              setLinkedIssueError(null);
              setLinkedIssueRetry((value) => value + 1);
            }}
          >
            Retry ticket
          </Button>
        </Card>
      ) : selected ? (
        <article aria-labelledby="issue-heading" className="space-y-5">
          <header>
            <p className="font-mono text-sm font-medium text-indigo-600">
              {projectKey}-{selected.number}
            </p>
            <h1
              id="issue-heading"
              className="mt-1 wrap-anywhere text-2xl font-semibold tracking-tight text-zinc-900"
            >
              {selected.title}
            </h1>
          </header>
          <Card className="p-4 sm:p-5">
            <form
              id="edit-issue-form"
              className="space-y-4"
              onSubmit={handleUpdateIssue}
            >
              <p className="text-xs text-zinc-400">
                Reported by {selected.reporter.email} · Created{" "}
                {formatDate(selected.createdAt)}
              </p>
              <IssueFormFields
                mode="edit"
                draft={editDraft}
                onChange={(draft) => {
                  setEditDraft(draft);
                  setSaved(false);
                }}
                members={members}
                descriptionSlot={
                  <section className="space-y-3" aria-label="Issue description">
                    <div className="flex min-h-9 items-center justify-between gap-2">
                      <h2 className="text-sm font-medium text-zinc-800">
                        Description
                      </h2>
                      {!descriptionEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={startDescriptionEdit}
                          aria-label="Edit description"
                          className="min-h-9"
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            className="size-4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="m14 6 4 4M4 20l4.5-1L20 7.5a1.4 1.4 0 0 0 0-2L18.5 4a1.4 1.4 0 0 0-2 0L5 15.5 4 20Z" />
                          </svg>{" "}
                          Edit
                        </Button>
                      )}
                    </div>
                    {descriptionEdit ? (
                      <>
                        <DescriptionEditor
                          id="edit-description"
                          autoFocus
                          text={descriptionEdit.description}
                          document={descriptionEdit.descriptionDoc}
                          onChange={(description, descriptionDoc) =>
                            setDescriptionEdit({ description, descriptionDoc })
                          }
                        />
                        {descriptionError && (
                          <ErrorText>{descriptionError}</ErrorText>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <Button
                            className="min-h-9"
                            size="sm"
                            disabled={
                              saving ||
                              descriptionSaving ||
                              descriptionEdit.description.length > 5000
                            }
                            onClick={() => void saveDescription()}
                          >
                            {descriptionSaving
                              ? "Saving..."
                              : "Save description"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="min-h-9"
                            disabled={descriptionSaving}
                            onClick={() => setDescriptionEdit(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </>
                    ) : selected.description || selected.descriptionDoc ? (
                      <DescriptionPreview
                        text={selected.description ?? ""}
                        document={selected.descriptionDoc ?? null}
                      />
                    ) : (
                      <p className="text-sm text-zinc-500">No description</p>
                    )}
                    {descriptionSaved && (
                      <p role="status" className="text-xs text-emerald-700">
                        Description saved.
                      </p>
                    )}
                  </section>
                }
              />
              {editError ? <ErrorText>{editError}</ErrorText> : null}
              {saved ? (
                <p role="status" className="text-sm text-emerald-700">
                  Changes saved.
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-200 pt-4">
                {canDelete ? (
                  <Button
                    variant="danger-ghost"
                    className="mr-auto min-h-10"
                    onClick={() => openDelete(selected)}
                  >
                    Delete issue
                  </Button>
                ) : null}
                <Button
                  type="submit"
                  className="min-h-10"
                  disabled={saving || descriptionSaving}
                >
                  {saving ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </form>
          </Card>

          <div className="space-y-3 border-t border-zinc-200 pt-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">Comments</h2>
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
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              {isAuthor ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="min-h-8"
                                  onClick={() => startEditComment(comment)}
                                >
                                  Edit
                                </Button>
                              ) : null}
                              {canRemove ? (
                                <Button
                                  variant="danger-ghost"
                                  size="sm"
                                  className="min-h-8"
                                  onClick={() => {
                                    void handleDeleteComment(comment);
                                  }}
                                >
                                  Delete
                                </Button>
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
              <h2 className="text-sm font-semibold text-zinc-900">Activity</h2>
              <span className="text-xs text-zinc-400">{activities.length}</span>
            </div>

            {activitiesLoading ? (
              <p className="text-xs text-zinc-400">Loading activity...</p>
            ) : activitiesError ? (
              <div className="space-y-2">
                <ErrorText>{activitiesError}</ErrorText>
                <Button variant="secondary" size="sm" onClick={retryActivities}>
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
        </article>
      ) : null}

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
