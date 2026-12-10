export type GlobalRole = "USER" | "ADMIN";
export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER";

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

export type WorkspaceMember = {
  id: string;
  role: WorkspaceRole;
  createdAt: string;
  user: {
    id: string;
    email: string;
  };
};
