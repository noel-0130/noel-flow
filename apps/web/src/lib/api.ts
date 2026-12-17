import { tokenStore } from "./tokens";
import type {
  ActivityListResult,
  ActivityType,
  AuthResult,
  Comment,
  CommentListResult,
  Issue,
  IssueListResult,
  IssuePriority,
  IssueStatus,
  IssueType,
  NotificationListResult,
  Notification,
  Project,
  ProjectSummary,
  User,
  Workspace,
  WorkspaceListItem,
  WorkspaceMember,
} from "./types";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

const AUTH_EXEMPT = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
]);

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type ApiFetchOptions = {
  method?: string;
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
};

let refreshPromise: Promise<boolean> | null = null;

async function requestRefresh(): Promise<boolean> {
  const { refreshToken } = tokenStore.get();
  if (!refreshToken) return false;

  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    tokenStore.clear();
    return false;
  }

  const result = (await response.json()) as AuthResult;
  tokenStore.set(result.accessToken, result.refreshToken);
  return true;
}

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: unknown };
    if (typeof data.message === "string") return data.message;
    if (Array.isArray(data.message)) return data.message.join(", ");
  } catch {
    return response.statusText || "Request failed";
  }
  return response.statusText || "Request failed";
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { method = "GET", body, auth = true, signal } = options;

  const send = (token: string | null) =>
    fetch(`${API_URL}${path}`, {
      method,
      signal,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  let response = await send(auth ? tokenStore.get().accessToken : null);

  if (response.status === 401 && auth && !AUTH_EXEMPT.has(path)) {
    refreshPromise ??= requestRefresh().finally(() => {
      refreshPromise = null;
    });

    const refreshed = await refreshPromise;
    if (refreshed) {
      response = await send(tokenStore.get().accessToken);
    }
  }

  if (!response.ok) {
    const message = await parseError(response);
    if (response.status === 401) tokenStore.clear();
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const authApi = {
  register: (email: string, password: string) =>
    apiFetch<AuthResult>("/auth/register", {
      method: "POST",
      body: { email, password },
      auth: false,
    }),
  login: (email: string, password: string) =>
    apiFetch<AuthResult>("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    }),
  me: () => apiFetch<User>("/auth/me"),
  logout: (refreshToken: string) =>
    apiFetch<{ success: boolean }>("/auth/logout", {
      method: "POST",
      body: { refreshToken },
      auth: false,
    }),
};

export const workspacesApi = {
  list: () => apiFetch<WorkspaceListItem[]>("/workspaces"),
  create: (name: string) =>
    apiFetch<Workspace>("/workspaces", { method: "POST", body: { name } }),
  get: (workspaceId: string) =>
    apiFetch<Workspace>(`/workspaces/${workspaceId}`),
  update: (workspaceId: string, body: { name?: string; slug?: string }) =>
    apiFetch<Workspace>(`/workspaces/${workspaceId}`, {
      method: "PATCH",
      body,
    }),
  remove: (workspaceId: string) =>
    apiFetch<void>(`/workspaces/${workspaceId}`, { method: "DELETE" }),
  listMembers: (workspaceId: string) =>
    apiFetch<WorkspaceMember[]>(`/workspaces/${workspaceId}/members`),
  addMember: (
    workspaceId: string,
    body: { email: string; role?: "ADMIN" | "MEMBER" },
  ) =>
    apiFetch<WorkspaceMember>(`/workspaces/${workspaceId}/members`, {
      method: "POST",
      body,
    }),
  updateMemberRole: (
    workspaceId: string,
    memberId: string,
    role: "ADMIN" | "MEMBER",
  ) =>
    apiFetch<WorkspaceMember>(
      `/workspaces/${workspaceId}/members/${memberId}`,
      { method: "PATCH", body: { role } },
    ),
  removeMember: (workspaceId: string, memberId: string) =>
    apiFetch<void>(`/workspaces/${workspaceId}/members/${memberId}`, {
      method: "DELETE",
    }),
};

export const projectsApi = {
  list: (workspaceId: string) =>
    apiFetch<ProjectSummary[]>(`/workspaces/${workspaceId}/projects`),
  get: (workspaceId: string, projectId: string) =>
    apiFetch<Project>(`/workspaces/${workspaceId}/projects/${projectId}`),
  create: (
    workspaceId: string,
    body: { name: string; key: string; description?: string },
  ) =>
    apiFetch<Project>(`/workspaces/${workspaceId}/projects`, {
      method: "POST",
      body,
    }),
  update: (
    workspaceId: string,
    projectId: string,
    body: { name?: string; key?: string; description?: string },
  ) =>
    apiFetch<Project>(`/workspaces/${workspaceId}/projects/${projectId}`, {
      method: "PATCH",
      body,
    }),
  remove: (workspaceId: string, projectId: string) =>
    apiFetch<void>(`/workspaces/${workspaceId}/projects/${projectId}`, {
      method: "DELETE",
    }),
};

export type IssueListQuery = {
  status?: IssueStatus;
  priority?: IssuePriority;
  type?: IssueType;
  assigneeId?: string;
  q?: string;
  take?: number;
  skip?: number;
};

export type CreateIssuePayload = {
  title: string;
  description?: string;
  descriptionDoc?: Issue["descriptionDoc"];
  status?: IssueStatus;
  priority?: IssuePriority;
  type?: IssueType;
  assigneeId?: string;
};

export type UpdateIssuePayload = {
  title?: string;
  description?: string;
  descriptionDoc?: Issue["descriptionDoc"];
  status?: IssueStatus;
  priority?: IssuePriority;
  type?: IssueType;
  assigneeId?: string | null;
};

function issueQueryString(query: IssueListQuery): string {
  const params = new URLSearchParams();

  if (query.status) params.set("status", query.status);
  if (query.priority) params.set("priority", query.priority);
  if (query.type) params.set("type", query.type);
  if (query.assigneeId) params.set("assigneeId", query.assigneeId);
  if (query.q) params.set("q", query.q);
  if (query.take !== undefined) params.set("take", String(query.take));
  if (query.skip !== undefined) params.set("skip", String(query.skip));

  const value = params.toString();
  return value ? `?${value}` : "";
}

export type CommentListQuery = {
  take?: number;
  skip?: number;
};

function commentQueryString(query: CommentListQuery): string {
  const params = new URLSearchParams();
  if (query.take !== undefined) params.set("take", String(query.take));
  if (query.skip !== undefined) params.set("skip", String(query.skip));
  const value = params.toString();
  return value ? `?${value}` : "";
}

export const commentsApi = {
  list: (
    workspaceId: string,
    projectId: string,
    issueId: string,
    query: CommentListQuery = {},
  ) =>
    apiFetch<CommentListResult>(
      `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments${commentQueryString(
        query,
      )}`,
    ),
  create: (
    workspaceId: string,
    projectId: string,
    issueId: string,
    body: { body: string },
  ) =>
    apiFetch<Comment>(
      `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments`,
      { method: "POST", body },
    ),
  update: (
    workspaceId: string,
    projectId: string,
    issueId: string,
    commentId: string,
    body: { body: string },
  ) =>
    apiFetch<Comment>(
      `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments/${commentId}`,
      { method: "PATCH", body },
    ),
  remove: (
    workspaceId: string,
    projectId: string,
    issueId: string,
    commentId: string,
  ) =>
    apiFetch<void>(
      `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments/${commentId}`,
      { method: "DELETE" },
    ),
};

export type ActivityListQuery = {
  issueId?: string;
  type?: ActivityType;
  take?: number;
  skip?: number;
};

function activityQueryString(
  query: Omit<ActivityListQuery, "issueId">,
): string {
  const params = new URLSearchParams();
  if (query.type) params.set("type", query.type);
  if (query.take !== undefined) params.set("take", String(query.take));
  if (query.skip !== undefined) params.set("skip", String(query.skip));
  const value = params.toString();
  return value ? `?${value}` : "";
}

export const activityApi = {
  list: (
    workspaceId: string,
    projectId: string,
    query: ActivityListQuery = {},
  ) => {
    const { issueId, ...rest } = query;
    const base = issueId
      ? `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/activity`
      : `/workspaces/${workspaceId}/projects/${projectId}/activity`;
    return apiFetch<ActivityListResult>(`${base}${activityQueryString(rest)}`);
  },
};

export type NotificationListQuery = {
  take?: number;
  skip?: number;
  unreadOnly?: boolean;
};

function notificationQueryString(query: NotificationListQuery): string {
  const params = new URLSearchParams();
  if (query.take !== undefined) params.set("take", String(query.take));
  if (query.skip !== undefined) params.set("skip", String(query.skip));
  if (query.unreadOnly !== undefined) params.set("unreadOnly", String(query.unreadOnly));
  const value = params.toString();
  return value ? `?${value}` : "";
}

export const notificationsApi = {
  list: (query: NotificationListQuery = {}) =>
    apiFetch<NotificationListResult>(`/notifications${notificationQueryString(query)}`),
  markRead: (id: string) =>
    apiFetch<Notification>(`/notifications/${id}/read`, { method: "PATCH" }),
  markAllRead: () =>
    apiFetch<{ updated: number }>("/notifications/read-all", { method: "POST" }),
};

export const issuesApi = {
  get: (workspaceId: string, projectId: string, issueId: string) =>
    apiFetch<Issue>(
      `/workspaces/${workspaceId}/projects/${projectId}/issues/${encodeURIComponent(issueId)}`,
    ),
  list: (workspaceId: string, projectId: string, query: IssueListQuery = {}) =>
    apiFetch<IssueListResult>(
      `/workspaces/${workspaceId}/projects/${projectId}/issues${issueQueryString(
        query,
      )}`,
    ),
  create: (workspaceId: string, projectId: string, body: CreateIssuePayload) =>
    apiFetch<Issue>(`/workspaces/${workspaceId}/projects/${projectId}/issues`, {
      method: "POST",
      body,
    }),
  update: (
    workspaceId: string,
    projectId: string,
    issueId: string,
    body: UpdateIssuePayload,
  ) =>
    apiFetch<Issue>(
      `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}`,
      { method: "PATCH", body },
    ),
  remove: (workspaceId: string, projectId: string, issueId: string) =>
    apiFetch<void>(
      `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}`,
      { method: "DELETE" },
    ),
};
