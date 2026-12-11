import { BadRequestException, NotFoundException } from "@nestjs/common";
import {
  ActivityType,
  IssuePriority,
  IssueStatus,
  IssueType,
} from "@prisma/client";
import { ActivityService } from "../activity/activity.service";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { IssuesService } from "./issues.service";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

const prismaMock = {
  project: {
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  workspaceMember: {
    findUnique: jest.fn(),
  },
  issue: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  $transaction: jest.fn(),
};

const realtimeMock = {
  emitIssueCreated: jest.fn(),
  emitIssueUpdated: jest.fn(),
  emitIssueDeleted: jest.fn(),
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
const issueRecord = {
  id: "issue_1",
  projectId: "proj_1",
  number: 1,
  title: "Fix bug",
  description: null,
  status: IssueStatus.BACKLOG,
  priority: IssuePriority.MEDIUM,
  type: IssueType.TASK,
  reporterId: "user_1",
  assigneeId: null,
  createdAt,
  updatedAt: createdAt,
  reporter: { id: "user_1", email: "reporter@example.com" },
  assignee: null,
};

const activityRecord = {
  id: "activity_1",
  type: ActivityType.ISSUE_CREATED,
  actor: { id: "user_1", email: "reporter@example.com" },
};

describe("IssuesService", () => {
  let service: IssuesService;

  beforeEach(() => {
    jest.resetAllMocks();
    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: unknown) => unknown) => callback(prismaMock),
    );
    prismaMock.project.findFirst.mockResolvedValue({ id: "proj_1" });
    activityMock.record.mockResolvedValue(activityRecord);
    notificationsMock.recordMany.mockResolvedValue([]);
    service = new IssuesService(
      prismaMock as unknown as PrismaService,
      realtimeMock as unknown as RealtimeGateway,
      activityMock as unknown as ActivityService,
      notificationsMock as any,
    );
  });

  describe("create", () => {
    it("increments the project counter and creates the issue", async () => {
      prismaMock.project.update.mockResolvedValue({ issueCounter: 1 });
      prismaMock.issue.create.mockResolvedValue(issueRecord);
      activityMock.record.mockResolvedValue(activityRecord);
    notificationsMock.recordMany.mockResolvedValue([]);

      const result = await service.create("ws_1", "proj_1", "user_1", {
        title: " Fix bug ",
      });

      expect(prismaMock.project.update).toHaveBeenCalledWith({
        where: { id: "proj_1" },
        data: { issueCounter: { increment: 1 } },
        select: { issueCounter: true },
      });
      expect(prismaMock.issue.create).toHaveBeenCalledWith({
        data: {
          projectId: "proj_1",
          number: 1,
          title: "Fix bug",
          description: null,
          status: IssueStatus.BACKLOG,
          priority: IssuePriority.MEDIUM,
          type: IssueType.TASK,
          reporterId: "user_1",
          assigneeId: null,
        },
        include: {
          reporter: { select: { id: true, email: true } },
          assignee: { select: { id: true, email: true } },
        },
      });
      expect(result).toBe(issueRecord);
      expect(realtimeMock.emitIssueCreated).toHaveBeenCalledWith(
        "proj_1",
        issueRecord,
      );
      expect(activityMock.record).toHaveBeenCalledWith(prismaMock, {
        workspaceId: "ws_1",
        projectId: "proj_1",
        issueId: "issue_1",
        actorId: "user_1",
        type: ActivityType.ISSUE_CREATED,
        metadata: { number: 1, title: "Fix bug" },
      });
      expect(realtimeMock.emitActivityCreated).toHaveBeenCalledWith(
        "proj_1",
        activityRecord,
      );
    });

    it("rejects an assignee who is not a workspace member", async () => {
      prismaMock.workspaceMember.findUnique.mockResolvedValue(null);

      await expect(
        service.create("ws_1", "proj_1", "user_1", {
          title: "Fix bug",
          assigneeId: "user_2",
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prismaMock.issue.create).not.toHaveBeenCalled();
    });

    it("throws when the project is not part of the workspace", async () => {
      prismaMock.project.findFirst.mockResolvedValue(null);

      await expect(
        service.create("ws_1", "proj_1", "user_1", { title: "Fix bug" }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe("list", () => {
    it("applies filters, search, and pagination", async () => {
      prismaMock.issue.findMany.mockResolvedValue([issueRecord]);
      prismaMock.issue.count.mockResolvedValue(1);

      const result = await service.list("ws_1", "proj_1", {
        status: IssueStatus.TODO,
        priority: IssuePriority.HIGH,
        type: IssueType.BUG,
        assigneeId: "user_2",
        q: " login ",
        take: 10,
        skip: 5,
      });

      expect(prismaMock.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            projectId: "proj_1",
            status: IssueStatus.TODO,
            priority: IssuePriority.HIGH,
            type: IssueType.BUG,
            assigneeId: "user_2",
            title: { contains: "login", mode: "insensitive" },
          },
          take: 10,
          skip: 5,
        }),
      );
      expect(result).toEqual({
        items: [issueRecord],
        total: 1,
        take: 10,
        skip: 5,
      });
    });

    it("defaults to the first page of fifty results", async () => {
      prismaMock.issue.findMany.mockResolvedValue([]);
      prismaMock.issue.count.mockResolvedValue(0);

      const result = await service.list("ws_1", "proj_1", {});

      expect(prismaMock.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50, skip: 0 }),
      );
      expect(result).toEqual({ items: [], total: 0, take: 50, skip: 0 });
    });
  });

  describe("getById", () => {
    it("returns the issue scoped to the project", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(issueRecord);

      const result = await service.getById("ws_1", "proj_1", "issue_1");

      expect(prismaMock.issue.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "issue_1", projectId: "proj_1" },
        }),
      );
      expect(result).toBe(issueRecord);
    });

    it("throws when the issue does not exist", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(null);

      await expect(
        service.getById("ws_1", "proj_1", "issue_1"),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe("update", () => {
    it("updates fields and connects a valid assignee", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(issueRecord);
      prismaMock.workspaceMember.findUnique.mockResolvedValue({
        user: { email: "assignee@example.com" },
      });
      prismaMock.issue.update.mockResolvedValue(issueRecord);

      await service.update("ws_1", "proj_1", "issue_1", "user_1", {
        title: " Updated ",
        status: IssueStatus.IN_PROGRESS,
        priority: IssuePriority.HIGH,
        assigneeId: "user_2",
      });

      expect(prismaMock.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "issue_1" },
          data: {
            title: "Updated",
            status: IssueStatus.IN_PROGRESS,
            priority: IssuePriority.HIGH,
            assignee: { connect: { id: "user_2" } },
          },
        }),
      );
      expect(activityMock.record).toHaveBeenCalledWith(prismaMock, {
        workspaceId: "ws_1",
        projectId: "proj_1",
        issueId: "issue_1",
        actorId: "user_1",
        type: ActivityType.ISSUE_UPDATED,
        metadata: {
          changes: [
            { field: "title", from: "Fix bug", to: "Updated" },
            {
              field: "status",
              from: IssueStatus.BACKLOG,
              to: IssueStatus.IN_PROGRESS,
            },
            {
              field: "priority",
              from: IssuePriority.MEDIUM,
              to: IssuePriority.HIGH,
            },
            { field: "assignee", from: null, to: "assignee@example.com" },
          ],
        },
      });
    });

    it("does not record activity when nothing changes", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(issueRecord);
      prismaMock.issue.update.mockResolvedValue(issueRecord);

      await service.update("ws_1", "proj_1", "issue_1", "user_1", {
        title: "Fix bug",
        status: IssueStatus.BACKLOG,
      });

      expect(prismaMock.issue.update).toHaveBeenCalled();
      expect(activityMock.record).not.toHaveBeenCalled();
    });

    it("disconnects the assignee when null is provided", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(issueRecord);
      prismaMock.issue.update.mockResolvedValue(issueRecord);

      await service.update("ws_1", "proj_1", "issue_1", "user_1", {
        assigneeId: null,
      });

      expect(prismaMock.workspaceMember.findUnique).not.toHaveBeenCalled();
      expect(prismaMock.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { assignee: { disconnect: true } } }),
      );
    });

    it("rejects an assignee who is not a workspace member", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(issueRecord);
      prismaMock.workspaceMember.findUnique.mockResolvedValue(null);

      await expect(
        service.update("ws_1", "proj_1", "issue_1", "user_1", {
          assigneeId: "user_9",
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prismaMock.issue.update).not.toHaveBeenCalled();
    });

    it("emits an update event after saving", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(issueRecord);
      prismaMock.issue.update.mockResolvedValue(issueRecord);
      activityMock.record.mockResolvedValue(activityRecord);
    notificationsMock.recordMany.mockResolvedValue([]);

      await service.update("ws_1", "proj_1", "issue_1", "user_1", {
        status: IssueStatus.DONE,
      });

      expect(realtimeMock.emitIssueUpdated).toHaveBeenCalledWith(
        "proj_1",
        issueRecord,
      );
      expect(realtimeMock.emitActivityCreated).toHaveBeenCalledWith(
        "proj_1",
        activityRecord,
      );
    });
  });

  describe("remove", () => {
    it("deletes the scoped issue and emits a delete event", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(issueRecord);

      await service.remove("ws_1", "proj_1", "issue_1");

      expect(prismaMock.issue.delete).toHaveBeenCalledWith({
        where: { id: "issue_1" },
      });
      expect(realtimeMock.emitIssueDeleted).toHaveBeenCalledWith(
        "proj_1",
        "issue_1",
      );
    });
  });
});
