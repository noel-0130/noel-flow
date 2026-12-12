import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { PrismaService } from "../prisma/prisma.service";
import {
  addMember,
  auth,
  createComment,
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
  actorId: string;
  metadata: {
    commentId?: string;
    excerpt?: string;
  };
}

interface NotificationItem {
  id: string;
  type: string;
  readAt: string | null;
  metadata: { excerpt?: string };
}

interface CollaborationFixture extends WorkspaceFixture {
  member: Awaited<ReturnType<typeof registerUser>>;
  issueId: string;
}

describe("Comments and notifications (integration)", () => {
  let context: IntegrationApp;
  let app: INestApplication;
  let prisma: PrismaService;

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
  });

  async function seedCollaboration(): Promise<CollaborationFixture> {
    const fixture = await createWorkspaceFixture(app);
    const member = await registerUser(app, "dev@example.com");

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
      { title: "Collaboration issue", assigneeId: member.user.id },
    );

    return { ...fixture, member, issueId: issue.id };
  }

  function commentsPath(fixture: WorkspaceFixture, issueId: string): string {
    return `/workspaces/${fixture.workspaceId}/projects/${fixture.projectId}/issues/${issueId}/comments`;
  }

  async function memberNotifications(
    fixture: CollaborationFixture,
    unreadOnly = false,
  ): Promise<{
    items: NotificationItem[];
    total: number;
    unreadCount: number;
  }> {
    const query = unreadOnly ? "?unreadOnly=true" : "";
    const response = await request(app.getHttpServer())
      .get(`/notifications${query}`)
      .set(auth(fixture.member.accessToken))
      .expect(200);

    return response.body as {
      items: NotificationItem[];
      total: number;
      unreadCount: number;
    };
  }

  it("creates a comment with activity and a notification for the assignee", async () => {
    const fixture = await seedCollaboration();

    const comment = await createComment(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      fixture.projectId,
      fixture.issueId,
      "Looks good",
    );

    expect(comment.body).toBe("Looks good");
    expect(comment.author).toEqual({
      id: fixture.owner.user.id,
      email: "owner@example.com",
    });

    const list = await request(app.getHttpServer())
      .get(commentsPath(fixture, fixture.issueId))
      .set(auth(fixture.owner.accessToken))
      .expect(200);

    expect(list.body.total).toBe(1);
    expect(list.body.items[0].id).toBe(comment.id);

    const activity = await request(app.getHttpServer())
      .get(
        `/workspaces/${fixture.workspaceId}/projects/${fixture.projectId}/activity`,
      )
      .set(auth(fixture.owner.accessToken))
      .expect(200);

    const commentActivity = (activity.body.items as ActivityItem[]).find(
      (item) => item.type === "COMMENT_CREATED",
    );

    expect(commentActivity).toMatchObject({
      actorId: fixture.owner.user.id,
      metadata: { commentId: comment.id, excerpt: "Looks good" },
    });

    const notifications = await memberNotifications(fixture);
    const commentNotification = notifications.items.find(
      (item) => item.type === "COMMENT_CREATED",
    );

    expect(commentNotification).toMatchObject({
      metadata: { excerpt: "Looks good" },
    });
  });

  it("allows only the author to edit a comment", async () => {
    const fixture = await seedCollaboration();

    const comment = await createComment(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      fixture.projectId,
      fixture.issueId,
      "Original",
    );

    await request(app.getHttpServer())
      .patch(`${commentsPath(fixture, fixture.issueId)}/${comment.id}`)
      .set(auth(fixture.member.accessToken))
      .send({ body: "Hijacked" })
      .expect(403);

    const updated = await request(app.getHttpServer())
      .patch(`${commentsPath(fixture, fixture.issueId)}/${comment.id}`)
      .set(auth(fixture.owner.accessToken))
      .send({ body: "Edited" })
      .expect(200);

    expect(updated.body.body).toBe("Edited");

    const activity = await request(app.getHttpServer())
      .get(
        `/workspaces/${fixture.workspaceId}/projects/${fixture.projectId}/activity`,
      )
      .set(auth(fixture.owner.accessToken))
      .expect(200);

    expect(
      (activity.body.items as ActivityItem[]).some(
        (item) =>
          item.type === "COMMENT_UPDATED" && item.metadata.excerpt === "Edited",
      ),
    ).toBe(true);
  });

  it("blocks member moderation of another author comment but allows the author", async () => {
    const fixture = await seedCollaboration();

    const comment = await createComment(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      fixture.projectId,
      fixture.issueId,
      "Delete me",
    );

    await request(app.getHttpServer())
      .delete(`${commentsPath(fixture, fixture.issueId)}/${comment.id}`)
      .set(auth(fixture.member.accessToken))
      .expect(403);

    await expect(
      prisma.comment.findUnique({ where: { id: comment.id } }),
    ).resolves.not.toBeNull();

    await request(app.getHttpServer())
      .delete(`${commentsPath(fixture, fixture.issueId)}/${comment.id}`)
      .set(auth(fixture.owner.accessToken))
      .expect(204);

    await expect(
      prisma.comment.findUnique({ where: { id: comment.id } }),
    ).resolves.toBeNull();

    const activity = await request(app.getHttpServer())
      .get(
        `/workspaces/${fixture.workspaceId}/projects/${fixture.projectId}/activity`,
      )
      .set(auth(fixture.owner.accessToken))
      .expect(200);

    expect(
      (activity.body.items as ActivityItem[]).some(
        (item) => item.type === "COMMENT_DELETED",
      ),
    ).toBe(true);
  });

  it("marks a single notification and the remaining ones as read", async () => {
    const fixture = await seedCollaboration();

    await createComment(
      app,
      fixture.owner.accessToken,
      fixture.workspaceId,
      fixture.projectId,
      fixture.issueId,
      "Notify me",
    );

    const before = await memberNotifications(fixture);
    expect(before.unreadCount).toBe(2);

    const first = before.items[0];
    expect(first).toBeDefined();

    const marked = await request(app.getHttpServer())
      .patch(`/notifications/${first?.id}/read`)
      .set(auth(fixture.member.accessToken))
      .expect(200);

    expect(marked.body.readAt).toEqual(expect.any(String));

    const afterSingle = await memberNotifications(fixture, true);
    expect(afterSingle.total).toBe(1);
    expect(afterSingle.unreadCount).toBe(1);

    const readAll = await request(app.getHttpServer())
      .post("/notifications/read-all")
      .set(auth(fixture.member.accessToken))
      .expect(201);

    expect(readAll.body).toEqual({ updated: 1 });

    const afterAll = await memberNotifications(fixture, true);
    expect(afterAll.total).toBe(0);
    expect(afterAll.unreadCount).toBe(0);
  });

  it("does not let another user mark a notification as read", async () => {
    const fixture = await seedCollaboration();
    const notifications = await memberNotifications(fixture);
    const first = notifications.items[0];
    expect(first).toBeDefined();

    await request(app.getHttpServer())
      .patch(`/notifications/${first?.id}/read`)
      .set(auth(fixture.owner.accessToken))
      .expect(404);
  });
});
