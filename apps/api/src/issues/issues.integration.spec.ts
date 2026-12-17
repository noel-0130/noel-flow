import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { PrismaService } from "../prisma/prisma.service";
import {
  addMember,
  auth,
  createIssue,
  createWorkspaceFixture,
  registerUser,
  WorkspaceFixture,
} from "../testing/integration/actions";
import {
  createIntegrationApp,
  IntegrationApp,
} from "../testing/integration/create-integration-app";
import { resetDatabase } from "../testing/integration/reset-database";

interface ActivityItem {
  type: string;
  issueId: string;
  metadata: {
    changes?: Array<Record<string, unknown>>;
    excerpt?: string;
  };
}

interface NotificationItem {
  type: string;
  issue: { id: string; number: number; title: string };
}

describe("Issues (integration)", () => {
  let context: IntegrationApp;
  let app: INestApplication;
  let prisma: PrismaService;
  let fixture: WorkspaceFixture;

  beforeAll(async () => {
    context = await createIntegrationApp();
    app = context.app;
    prisma = context.prisma;
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    fixture = await createWorkspaceFixture(app);
  });

  function issuesPath(): string {
    return `/workspaces/${fixture.workspaceId}/projects/${fixture.projectId}/issues`;
  }

  async function projectActivity(): Promise<ActivityItem[]> {
    const response = await request(app.getHttpServer())
      .get(
        `/workspaces/${fixture.workspaceId}/projects/${fixture.projectId}/activity`,
      )
      .set(auth(fixture.owner.accessToken))
      .expect(200);

    return response.body.items as ActivityItem[];
  }

  it("persists formatted descriptions, keeps plain-text compatibility, and rejects unsupported formatting", async () => {
    const descriptionDoc = {
      type: "doc",
      content: [{
        type: "heading", attrs: { level: 2, textAlign: "center" },
        content: [{ type: "text", text: "Launch plan", marks: [
          { type: "bold" },
          { type: "italic" },
          { type: "textStyle", attrs: { fontFamily: "Georgia", fontSize: "18px" } },
        ] }],
      }],
    };
    const headers = auth(fixture.owner.accessToken);
    const created = await request(app.getHttpServer()).post(issuesPath()).set(headers)
      .send({ title: "Rich issue", descriptionDoc }).expect(201);
    const issueUrl = issuesPath() + "/" + (created.body.id as string);
    const reloaded = await request(app.getHttpServer()).get(issueUrl).set(headers).expect(200);
    expect(reloaded.body).toMatchObject({ description: "Launch plan", descriptionDoc });

    await request(app.getHttpServer()).patch(issueUrl).set(headers).send({
      descriptionDoc: { type: "doc", content: [{ type: "image", attrs: { src: "/unapproved" } }] },
    }).expect(400);

    const plain = await request(app.getHttpServer()).patch(issueUrl).set(headers)
      .send({ description: "Edited as plain text" }).expect(200);
    expect(plain.body).toMatchObject({ description: "Edited as plain text", descriptionDoc: null });
  });

  it("creates issues with sequential numbers, defaults, and reporter", async () => {
    const first = await createIssue(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      fixture.projectId,
      { title: "First issue" },
    );
    const second = await createIssue(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      fixture.projectId,
      { title: "Second issue", status: "IN_PROGRESS" },
    );

    expect(first.number).toBe(1);
    expect(second.number).toBe(2);
    expect(first).toMatchObject({
      status: "BACKLOG",
      priority: "MEDIUM",
      type: "TASK",
    });
    expect(first.reporter).toEqual({
      id: fixture.owner.user.id,
      email: "owner@example.com",
    });

    const list = await request(app.getHttpServer())
      .get(issuesPath())
      .set(auth(fixture.owner.accessToken))
      .expect(200);

    expect(list.body.total).toBe(2);
    expect(list.body.items).toHaveLength(2);

    const filtered = await request(app.getHttpServer())
      .get(`${issuesPath()}?status=IN_PROGRESS`)
      .set(auth(fixture.owner.accessToken))
      .expect(200);

    expect(filtered.body.total).toBe(1);
    expect(filtered.body.items[0].id).toBe(second.id);
  });

  it("assigns an issue to a member and records activity + notification", async () => {
    const assignee = await registerUser(app, "dev@example.com");
    await addMember(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      "dev@example.com",
    );

    const issue = await createIssue(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      fixture.projectId,
      { title: "Assigned issue", assigneeId: assignee.user.id },
    );

    expect(issue.assignee).toEqual({
      id: assignee.user.id,
      email: "dev@example.com",
    });

    const notifications = await request(app.getHttpServer())
      .get("/notifications")
      .set(auth(assignee.accessToken))
      .expect(200);

    expect(notifications.body.total).toBe(1);
    expect(notifications.body.items[0] as NotificationItem).toMatchObject({
      type: "ISSUE_ASSIGNED",
      issue: { id: issue.id, number: 1 },
    });

    const activities = await projectActivity();
    expect(activities).toHaveLength(1);
    expect(activities[0]).toMatchObject({
      type: "ISSUE_CREATED",
      issueId: issue.id,
    });
  });

  it("records a status change and notifies the assignee but not the actor", async () => {
    const assignee = await registerUser(app, "dev@example.com");
    await addMember(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      "dev@example.com",
    );

    const issue = await createIssue(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      fixture.projectId,
      { title: "Status change", assigneeId: assignee.user.id },
    );

    await request(app.getHttpServer())
      .patch(`${issuesPath()}/${issue.id}`)
      .set(auth(fixture.owner.accessToken))
      .send({ status: "DONE" })
      .expect(200);

    const activities = await projectActivity();
    const statusActivity = activities.find(
      (item) => item.type === "ISSUE_UPDATED",
    );

    expect(statusActivity).toBeDefined();
    expect(statusActivity?.metadata.changes).toEqual([
      { field: "status", from: "BACKLOG", to: "DONE" },
    ]);

    const assigneeNotifications = await request(app.getHttpServer())
      .get("/notifications")
      .set(auth(assignee.accessToken))
      .expect(200);

    const assigneeTypes = (
      assigneeNotifications.body.items as NotificationItem[]
    ).map((item) => item.type);

    expect(assigneeTypes).toEqual(
      expect.arrayContaining(["ISSUE_ASSIGNED", "ISSUE_STATUS_CHANGED"]),
    );

    const ownerNotifications = await request(app.getHttpServer())
      .get("/notifications")
      .set(auth(fixture.owner.accessToken))
      .expect(200);

    expect(ownerNotifications.body.total).toBe(0);
  });

  it("rejects an assignee who is not a workspace member", async () => {
    const outsider = await registerUser(app, "outsider@example.com");

    await request(app.getHttpServer())
      .post(issuesPath())
      .set(auth(fixture.owner.accessToken))
      .send({ title: "Invalid assignee", assigneeId: outsider.user.id })
      .expect(400);

    await expect(prisma.issue.count()).resolves.toBe(0);
  });

  it("blocks a non-member from the workspace issue routes", async () => {
    const outsider = await registerUser(app, "outsider@example.com");

    await request(app.getHttpServer())
      .get(issuesPath())
      .set(auth(outsider.accessToken))
      .expect(403);
  });

  it("allows only OWNER/ADMIN members to delete an issue", async () => {
    const member = await registerUser(app, "member@example.com");
    await addMember(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      "member@example.com",
      "MEMBER",
    );

    const issue = await createIssue(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      fixture.projectId,
      { title: "Delete me" },
    );

    await request(app.getHttpServer())
      .delete(`${issuesPath()}/${issue.id}`)
      .set(auth(member.accessToken))
      .expect(403);

    await expect(
      prisma.issue.findUnique({ where: { id: issue.id } }),
    ).resolves.not.toBeNull();

    await request(app.getHttpServer())
      .delete(`${issuesPath()}/${issue.id}`)
      .set(auth(fixture.owner.accessToken))
      .expect(204);

    await expect(
      prisma.issue.findUnique({ where: { id: issue.id } }),
    ).resolves.toBeNull();
  });
});
