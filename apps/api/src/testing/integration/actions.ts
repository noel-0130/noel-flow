import { INestApplication } from "@nestjs/common";
import request from "supertest";

export const DEFAULT_PASSWORD = "Password123!";

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    role: string;
    createdAt: string;
  };
}

export interface WorkspaceResponse {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
}

export interface ProjectResponse {
  id: string;
  name: string;
  key: string;
  workspaceId: string;
}

export interface IssueResponse {
  id: string;
  number: number;
  title: string;
  status: string;
  priority: string;
  type: string;
  reporter: { id: string; email: string };
  assignee: { id: string; email: string } | null;
}

export interface CommentResponse {
  id: string;
  body: string;
  author: { id: string; email: string };
}

export interface WorkspaceFixture {
  owner: AuthSession;
  workspaceId: string;
  projectId: string;
}

export function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

function http(app: INestApplication) {
  return request(app.getHttpServer());
}

export async function registerUser(
  app: INestApplication,
  email: string,
  password = DEFAULT_PASSWORD,
): Promise<AuthSession> {
  const response = await http(app)
    .post("/auth/register")
    .send({ email, password })
    .expect(201);

  return response.body as AuthSession;
}

export async function createWorkspace(
  app: INestApplication,
  token: string,
  name = "Acme",
): Promise<WorkspaceResponse> {
  const response = await http(app)
    .post("/workspaces")
    .set(auth(token))
    .send({ name })
    .expect(201);

  return response.body as WorkspaceResponse;
}

export async function createProject(
  app: INestApplication,
  token: string,
  workspaceId: string,
  key = "PLAT",
  name = "Platform",
): Promise<ProjectResponse> {
  const response = await http(app)
    .post(`/workspaces/${workspaceId}/projects`)
    .set(auth(token))
    .send({ name, key })
    .expect(201);

  return response.body as ProjectResponse;
}

export async function addMember(
  app: INestApplication,
  token: string,
  workspaceId: string,
  email: string,
  role: "ADMIN" | "MEMBER" = "MEMBER",
): Promise<void> {
  await http(app)
    .post(`/workspaces/${workspaceId}/members`)
    .set(auth(token))
    .send({ email, role })
    .expect(201);
}

export async function createIssue(
  app: INestApplication,
  token: string,
  workspaceId: string,
  projectId: string,
  body: Record<string, unknown>,
): Promise<IssueResponse> {
  const response = await http(app)
    .post(`/workspaces/${workspaceId}/projects/${projectId}/issues`)
    .set(auth(token))
    .send(body)
    .expect(201);

  return response.body as IssueResponse;
}

export async function createComment(
  app: INestApplication,
  token: string,
  workspaceId: string,
  projectId: string,
  issueId: string,
  body: string,
): Promise<CommentResponse> {
  const response = await http(app)
    .post(
      `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments`,
    )
    .set(auth(token))
    .send({ body })
    .expect(201);

  return response.body as CommentResponse;
}

export async function createWorkspaceFixture(
  app: INestApplication,
  ownerEmail = "owner@example.com",
): Promise<WorkspaceFixture> {
  const owner = await registerUser(app, ownerEmail);
  const workspace = await createWorkspace(app, owner.accessToken);
  const project = await createProject(app, owner.accessToken, workspace.id);

  return {
    owner,
    workspaceId: workspace.id,
    projectId: project.id,
  };
}
