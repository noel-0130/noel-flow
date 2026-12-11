import { NotFoundException } from "@nestjs/common";
import { ActivityType, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ActivityService } from "./activity.service";

const prismaMock = {
  project: {
    findFirst: jest.fn(),
  },
  issue: {
    findFirst: jest.fn(),
  },
  activity: {
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
  },
};

const createdAt = new Date("2026-01-01T00:00:00.000Z");
const activityRecord = {
  id: "activity_1",
  workspaceId: "ws_1",
  projectId: "proj_1",
  issueId: "issue_1",
  actorId: "user_1",
  type: ActivityType.ISSUE_CREATED,
  metadata: { number: 1, title: "Fix bug" },
  createdAt,
  actor: { id: "user_1", email: "actor@example.com" },
};

describe("ActivityService", () => {
  let service: ActivityService;

  beforeEach(() => {
    jest.resetAllMocks();
    prismaMock.project.findFirst.mockResolvedValue({ id: "proj_1" });
    prismaMock.issue.findFirst.mockResolvedValue({ id: "issue_1" });
    service = new ActivityService(prismaMock as unknown as PrismaService);
  });

  describe("record", () => {
    it("stores the activity with its actor", async () => {
      prismaMock.activity.create.mockResolvedValue(activityRecord);

      const result = await service.record(
        prismaMock as unknown as Prisma.TransactionClient,
        {
          workspaceId: "ws_1",
          projectId: "proj_1",
          issueId: "issue_1",
          actorId: "user_1",
          type: ActivityType.ISSUE_CREATED,
          metadata: { number: 1, title: "Fix bug" },
        },
      );

      expect(prismaMock.activity.create).toHaveBeenCalledWith({
        data: {
          workspaceId: "ws_1",
          projectId: "proj_1",
          issueId: "issue_1",
          actorId: "user_1",
          type: ActivityType.ISSUE_CREATED,
          metadata: { number: 1, title: "Fix bug" },
        },
        include: { actor: { select: { id: true, email: true } } },
      });
      expect(result).toBe(activityRecord);
    });
  });

  describe("list", () => {
    it("returns project activity newest first with pagination metadata", async () => {
      prismaMock.activity.findMany.mockResolvedValue([activityRecord]);
      prismaMock.activity.count.mockResolvedValue(1);

      const result = await service.list("ws_1", "proj_1", {});

      expect(prismaMock.activity.findMany).toHaveBeenCalledWith({
        where: { workspaceId: "ws_1", projectId: "proj_1" },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 50,
        skip: 0,
        include: { actor: { select: { id: true, email: true } } },
      });
      expect(result).toEqual({
        items: [activityRecord],
        total: 1,
        take: 50,
        skip: 0,
      });
    });

    it("scopes the feed to an issue and applies filters", async () => {
      prismaMock.activity.findMany.mockResolvedValue([]);
      prismaMock.activity.count.mockResolvedValue(0);

      await service.list(
        "ws_1",
        "proj_1",
        { take: 10, skip: 5, type: ActivityType.COMMENT_CREATED },
        "issue_1",
      );

      expect(prismaMock.issue.findFirst).toHaveBeenCalledWith({
        where: { id: "issue_1", projectId: "proj_1" },
        select: { id: true },
      });
      expect(prismaMock.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            workspaceId: "ws_1",
            projectId: "proj_1",
            issueId: "issue_1",
            type: ActivityType.COMMENT_CREATED,
          },
          take: 10,
          skip: 5,
        }),
      );
    });

    it("rejects an unknown project", async () => {
      prismaMock.project.findFirst.mockResolvedValue(null);

      await expect(service.list("ws_1", "proj_1", {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it("rejects an issue outside the project", async () => {
      prismaMock.issue.findFirst.mockResolvedValue(null);

      await expect(
        service.list("ws_1", "proj_1", {}, "issue_1"),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
