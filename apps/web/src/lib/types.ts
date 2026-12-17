export type GlobalRole = "USER" | "ADMIN";
export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER";

export type IssueStatus =
  "BACKLOG" | "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";

export type IssuePriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type IssueType = "TASK" | "BUG" | "STORY";

export type User = {
  id: string;
  email: string;
  role: GlobalRole;
  createdAt: string;
};

export type AuthResult = {
  accessToken: string;
  refreshToken: string;
  user: User;
};

export type WorkspaceListItem = {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  role?: WorkspaceRole;
  memberCount: number;
  projectCount: number;
  createdAt: string;
  updatedAt: string;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    members: number;
    projects: number;
  };
};

export type Project = {
  id: string;
  workspaceId: string;
  name: string;
  key: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectSummary = Project & {
  issueCount: number;
  completedIssueCount: number;
};

export type WorkspaceMember = {
  id: string;
  role: WorkspaceRole;
  createdAt: string;
  user: {
    id: string;
    email: string;
  };
};

export type IssueUser = {
  id: string;
  email: string;
};

export type Issue = {
  id: string;
  projectId: string;
  number: number;
  title: string;
  description: string | null;
  descriptionDoc?: import("@tiptap/core").JSONContent | null;
  status: IssueStatus;
  priority: IssuePriority;
  type: IssueType;
  reporterId: string;
  assigneeId: string | null;
  createdAt: string;
  updatedAt: string;
  reporter: IssueUser;
  assignee: IssueUser | null;
};

export type IssueListResult = {
  items: Issue[];
  total: number;
  take: number;
  skip: number;
};

export type Comment = {
  id: string;
  issueId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: IssueUser;
};

export type CommentListResult = {
  items: Comment[];
  total: number;
  take: number;
  skip: number;
};

export type ActivityType =
  | "ISSUE_CREATED"
  | "ISSUE_UPDATED"
  | "COMMENT_CREATED"
  | "COMMENT_UPDATED"
  | "COMMENT_DELETED";

export type ActivityChangeField =
  "title" | "description" | "status" | "priority" | "type" | "assignee";

export type ActivityChange = {
  field: ActivityChangeField;
  from?: string | null;
  to?: string | null;
};

export type ActivityMetadata = {
  number?: number;
  title?: string;
  changes?: ActivityChange[];
  commentId?: string;
  excerpt?: string;
};

export type Activity = {
  id: string;
  workspaceId: string;
  projectId: string;
  issueId: string;
  actorId: string;
  type: ActivityType;
  metadata: ActivityMetadata;
  createdAt: string;
  actor: IssueUser;
};

export type ActivityListResult = {
  items: Activity[];
  total: number;
  take: number;
  skip: number;
};

export type NotificationType =
  | "ISSUE_ASSIGNED"
  | "ISSUE_STATUS_CHANGED"
  | "COMMENT_CREATED";

export type Notification = {
  id: string;
  userId: string;
  actorId: string;
  workspaceId: string;
  projectId: string;
  issueId: string;
  type: NotificationType;
  metadata: {
    issueNumber?: number;
    title?: string;
    from?: string;
    to?: string;
    commentId?: string;
    excerpt?: string;
  };
  readAt: string | null;
  createdAt: string;
  actor: IssueUser;
  issue: { id: string; number: number; title: string };
};

export type NotificationListResult = {
  items: Notification[];
  total: number;
  unreadCount: number;
  take: number;
  skip: number;
};
