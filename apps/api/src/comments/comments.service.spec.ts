import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { ActivityType, WorkspaceRole } from "@prisma/client";
import { ActivityService } from "../activity/activity.service";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { CommentsService } from "./comments.service";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

const prismaMock = {
  project: {
    findFirst: jest.fn(),
  },
  issue: {
    findFirst: jest.fn(),
  },
  comment: {
    findMany: jest.fn(),
    count: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  $transaction: jest.fn(),
};

const realtimeMock = {
  emitCommentCreated: jest.fn(),
  emitCommentUpdated: jest.fn(),
  emitCommentDeleted: jest.fn(),
  emitActivityCreated: jest.fn(),
  emitNotificationCreated: jest.fn(),
};

const activityMock = {
  record: jest.fn(),
};

const notificationsMock = {
  recordMany: jest.fn(),
};

const createdAt = new Date("2026-01-01T00:00:00.000Z");
const commentRecord = {
  id: "comment_1",
  issueId: "issue_1",
  authorId: "user_1",
  body: "Looks good",
  createdAt,
  updatedAt: createdAt,
  author: { id: "user_1", email: "author@example.com" },
};

const activityRecord = {
  id: "activity_1",
  actor: { id: "user_1", email: "author@example.com" },
};

describe("CommentsService", () => {
  let service: CommentsService;

  beforeEach(() => {
    jest.resetAllMocks();
    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: unknown) => unknown) => callback(prismaMock),
    );
    prismaMock.project.findFirst.mockResolvedValue({ id: "proj_1" });
    prismaMock.issue.findFirst.mockResolvedValue({ id: "issue_1", reporterId: "user_1", assigneeId: null, number: 1, title: "Issue" });
    notificationsMock.recordMany.mockResolvedValue([]);
    service = new CommentsService(
      prismaMock as unknown as PrismaService,
      realtimeMock as unknown as RealtimeGateway,
      activityMock as unknown as ActivityService,
      notificationsMock as any,
    );
  });

  describe("list", () => {
    it("returns comments oldest first with pagination metadata", async () => {
      prismaMock.comment.findMany.mockResolvedValue([commentRecord]);
      prismaMock.comment.count.mockResolvedValue(1);

      const result = await service.list("ws_1", "proj_1", "issue_1", {});

      expect(prismaMock.comment.findMany).toHaveBeenCalledWith({
        where: { issueId: "issue_1" },
        orderBy: { createdAt: "asc" },
        take: 50,
        skip: 0,
        include: { author: { select: { id: true, email: true } } },
      });
      expect(result).toEqual({
        items: [commentRecord],
        total: 1,
        take: 50,
        skip: 0,
      });
    });

    it("rejects an unknown project", async () => {
      prismaMock.project.findFirst.mockResolvedValue(null);

      await expect(
        service.list("ws_1", "proj_1", "issue_1", {}),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("rejects an issue outside the project", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(null);

      await expect(
        service.list("ws_1", "proj_1", "issue_1", {}),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe("create", () => {
    it("trims the body, stores the author, and emits realtime", async () => {
      prismaMock.comment.create.mockResolvedValue(commentRecord);
      activityMock.record.mockResolvedValue(activityRecord);

      const result = await service.create(
        "ws_1",
        "proj_1",
        "issue_1",
        "user_1",
        {
          body: "  Looks good  ",
        },
      );

      expect(prismaMock.comment.create).toHaveBeenCalledWith({
        data: { issueId: "issue_1", authorId: "user_1", body: "Looks good" },
        include: { author: { select: { id: true, email: true } } },
      });
      expect(realtimeMock.emitCommentCreated).toHaveBeenCalledWith(
        "proj_1",
        "issue_1",
        commentRecord,
      );
      expect(activityMock.record).toHaveBeenCalledWith(prismaMock, {
        workspaceId: "ws_1",
        projectId: "proj_1",
        issueId: "issue_1",
        actorId: "user_1",
        type: ActivityType.COMMENT_CREATED,
        metadata: { commentId: "comment_1", excerpt: "Looks good" },
      });
      expect(realtimeMock.emitActivityCreated).toHaveBeenCalledWith(
        "proj_1",
        activityRecord,
      );
      expect(result).toBe(commentRecord);
    });

    it("rejects a blank body", async () => {
      await expect(
        service.create("ws_1", "proj_1", "issue_1", "user_1", { body: "   " }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe("update", () => {
    it("updates an author-owned comment and emits realtime", async () => {
      prismaMock.comment.findFirst.mockResolvedValue(commentRecord);
      prismaMock.comment.update.mockResolvedValue({
        ...commentRecord,
        body: "Updated",
      });
      activityMock.record.mockResolvedValue(activityRecord);

      const result = await service.update(
        "ws_1",
        "proj_1",
        "issue_1",
        "comment_1",
        "user_1",
        { body: " Updated " },
      );

      expect(prismaMock.comment.update).toHaveBeenCalledWith({
        where: { id: "comment_1" },
        data: { body: "Updated" },
        include: { author: { select: { id: true, email: true } } },
      });
      expect(realtimeMock.emitCommentUpdated).toHaveBeenCalled();
      expect(activityMock.record).toHaveBeenCalledWith(prismaMock, {
        workspaceId: "ws_1",
        projectId: "proj_1",
        issueId: "issue_1",
        actorId: "user_1",
        type: ActivityType.COMMENT_UPDATED,
        metadata: { commentId: "comment_1", excerpt: "Updated" },
      });
      expect(realtimeMock.emitActivityCreated).toHaveBeenCalledWith(
        "proj_1",
        activityRecord,
      );
      expect(result.body).toBe("Updated");
    });

    it("does not record activity when the body is unchanged", async () => {
      prismaMock.comment.findFirst.mockResolvedValue(commentRecord);
      prismaMock.comment.update.mockResolvedValue(commentRecord);

      await service.update("ws_1", "proj_1", "issue_1", "comment_1", "user_1", {
        body: " Looks good ",
      });

      expect(prismaMock.comment.update).toHaveBeenCalled();
      expect(activityMock.record).not.toHaveBeenCalled();
      expect(realtimeMock.emitActivityCreated).not.toHaveBeenCalled();
    });

    it("forbids editing another author comment", async () => {
      prismaMock.comment.findFirst.mockResolvedValue(commentRecord);

      await expect(
        service.update("ws_1", "proj_1", "issue_1", "comment_1", "user_2", {
          body: "Hijack",
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("rejects an unknown comment", async () => {
      prismaMock.comment.findFirst.mockResolvedValue(null);

      await expect(
        service.update("ws_1", "proj_1", "issue_1", "comment_1", "user_1", {
          body: "Update",
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe("remove", () => {
    it("allows the author to delete and emits realtime", async () => {
      prismaMock.comment.findFirst.mockResolvedValue(commentRecord);
      activityMock.record.mockResolvedValue(activityRecord);

      await service.remove(
        "ws_1",
        "proj_1",
        "issue_1",
        "comment_1",
        "user_1",
        WorkspaceRole.MEMBER,
      );

      expect(prismaMock.comment.delete).toHaveBeenCalledWith({
        where: { id: "comment_1" },
      });
      expect(activityMock.record).toHaveBeenCalledWith(prismaMock, {
        workspaceId: "ws_1",
        projectId: "proj_1",
        issueId: "issue_1",
        actorId: "user_1",
        type: ActivityType.COMMENT_DELETED,
        metadata: { commentId: "comment_1", excerpt: "Looks good" },
      });
      expect(realtimeMock.emitCommentDeleted).toHaveBeenCalledWith(
        "proj_1",
        "issue_1",
        "comment_1",
      );
      expect(realtimeMock.emitActivityCreated).toHaveBeenCalledWith(
        "proj_1",
        activityRecord,
      );
    });

    it("allows workspace admins to moderate others comments", async () => {
      prismaMock.comment.findFirst.mockResolvedValue(commentRecord);

      await service.remove(
        "ws_1",
        "proj_1",
        "issue_1",
        "comment_1",
        "user_2",
        WorkspaceRole.ADMIN,
      );

      expect(prismaMock.comment.delete).toHaveBeenCalled();
    });

    it("forbids members from deleting others comments", async () => {
      prismaMock.comment.findFirst.mockResolvedValue(commentRecord);

      await expect(
        service.remove(
          "ws_1",
          "proj_1",
          "issue_1",
          "comment_1",
          "user_2",
          WorkspaceRole.MEMBER,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
