import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  ActivityType,
  IssuePriority,
  IssueStatus,
  IssueType,
  NotificationType,
  Prisma,
} from "@prisma/client";
import { isDeepStrictEqual } from "node:util";
import { readDescriptionDoc } from "./description-document";
import { ActivityChange } from "../activity/activity.types";
import { ActivityService } from "../activity/activity.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { CreateIssueDto } from "./dto/create-issue.dto";
import { ListIssuesQueryDto } from "./dto/list-issues-query.dto";
import { UpdateIssueDto } from "./dto/update-issue.dto";

const ISSUE_INCLUDE = {
  reporter: { select: { id: true, email: true } },
  assignee: { select: { id: true, email: true } },
} as const;

@Injectable()
export class IssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly activity: ActivityService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    workspaceId: string,
    projectId: string,
    reporterId: string,
    dto: CreateIssueDto,
  ) {
    await this.getProjectOrThrow(workspaceId, projectId);

    if (dto.assigneeId) {
      await this.assertAssigneeIsMember(workspaceId, dto.assigneeId);
    }

    const descriptionFields = dto.descriptionDoc ? readDescriptionDoc(dto.descriptionDoc) : { description: dto.description?.trim() || null };

    const { issue, activity, notifications } = await this.prisma.$transaction(async (tx) => {
      const project = await tx.project.update({
        where: { id: projectId },
        data: { issueCounter: { increment: 1 } },
        select: { issueCounter: true },
      });

      const issue = await tx.issue.create({
        data: {
          projectId,
          number: project.issueCounter,
          title: dto.title.trim(),
          ...descriptionFields,
          status: dto.status ?? IssueStatus.BACKLOG,
          priority: dto.priority ?? IssuePriority.MEDIUM,
          type: dto.type ?? IssueType.TASK,
          reporterId,
          assigneeId: dto.assigneeId ?? null,
        },
        include: ISSUE_INCLUDE,
      });

      const activity = await this.activity.record(tx, {
        workspaceId,
        projectId,
        issueId: issue.id,
        actorId: reporterId,
        type: ActivityType.ISSUE_CREATED,
        metadata: { number: issue.number, title: issue.title },
      });

      const notifications = issue.assigneeId
        ? await this.notifications.recordMany(tx, [
            {
              userId: issue.assigneeId,
              actorId: reporterId,
              workspaceId,
              projectId,
              issueId: issue.id,
              type: NotificationType.ISSUE_ASSIGNED,
              metadata: { issueNumber: issue.number, title: issue.title },
            },
          ])
        : [];

      return { issue, activity, notifications };
    });

    this.realtime.emitIssueCreated(projectId, issue);
    this.realtime.emitActivityCreated(projectId, activity);
    for (const notification of notifications) {
      this.realtime.emitNotificationCreated(notification.userId, notification);
    }
    return issue;
  }

  async list(
    workspaceId: string,
    projectId: string,
    query: ListIssuesQueryDto,
  ) {
    await this.getProjectOrThrow(workspaceId, projectId);

    const where: Prisma.IssueWhereInput = { projectId };
    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;
    if (query.type) where.type = query.type;
    if (query.assigneeId) where.assigneeId = query.assigneeId;

    const search = query.q?.trim();
    if (search) where.title = { contains: search, mode: "insensitive" };

    const take = query.take ?? 50;
    const skip = query.skip ?? 0;

    const [items, total] = await Promise.all([
      this.prisma.issue.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take,
        skip,
        include: ISSUE_INCLUDE,
      }),
      this.prisma.issue.count({ where }),
    ]);

    return { items, total, take, skip };
  }

  async getById(workspaceId: string, projectId: string, issueId: string) {
    await this.getProjectOrThrow(workspaceId, projectId);

    const issue = await this.prisma.issue.findFirst({
      where: { id: issueId, projectId },
      include: ISSUE_INCLUDE,
    });

    if (!issue) {
      throw new NotFoundException("Issue not found");
    }

    return issue;
  }

  async update(
    workspaceId: string,
    projectId: string,
    issueId: string,
    actorId: string,
    dto: UpdateIssueDto,
  ) {
    const issue = await this.getById(workspaceId, projectId, issueId);

    let assigneeEmail: string | null = null;
    if (dto.assigneeId !== undefined && dto.assigneeId !== null) {
      assigneeEmail = await this.assertAssigneeIsMember(
        workspaceId,
        dto.assigneeId,
      );
    }

    const data: Prisma.IssueUpdateInput = {};
    const changes: ActivityChange[] = [];

    if (dto.title !== undefined) {
      const title = dto.title.trim();
      data.title = title;
      if (title !== issue.title) {
        changes.push({ field: "title", from: issue.title, to: title });
      }
    }
    if (dto.descriptionDoc) {
      const formatted = readDescriptionDoc(dto.descriptionDoc);
      Object.assign(data, formatted);
      if (!isDeepStrictEqual(formatted.descriptionDoc, issue.descriptionDoc)) {
        changes.push({ field: "description" });
      }
    } else if (dto.description !== undefined || dto.descriptionDoc === null) {
      const description = dto.description?.trim() || null;
      if (description !== issue.description || (dto.descriptionDoc === null && issue.descriptionDoc)) {
        data.description = description;
        data.descriptionDoc = Prisma.DbNull;
        changes.push({ field: "description" });
      }
    }
    if (dto.status !== undefined) {
      data.status = dto.status;
      if (dto.status !== issue.status) {
        changes.push({ field: "status", from: issue.status, to: dto.status });
      }
    }
    if (dto.priority !== undefined) {
      data.priority = dto.priority;
      if (dto.priority !== issue.priority) {
        changes.push({
          field: "priority",
          from: issue.priority,
          to: dto.priority,
        });
      }
    }
    if (dto.type !== undefined) {
      data.type = dto.type;
      if (dto.type !== issue.type) {
        changes.push({ field: "type", from: issue.type, to: dto.type });
      }
    }
    if (dto.assigneeId !== undefined) {
      const nextAssigneeId = dto.assigneeId ?? null;
      data.assignee =
        nextAssigneeId === null
          ? { disconnect: true }
          : { connect: { id: nextAssigneeId } };
      if (nextAssigneeId !== issue.assigneeId) {
        changes.push({
          field: "assignee",
          from: issue.assignee?.email ?? null,
          to: nextAssigneeId === null ? null : assigneeEmail,
        });
      }
    }

    const { updated, activity, notifications } = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.issue.update({
        where: { id: issue.id },
        data,
        include: ISSUE_INCLUDE,
      });

      const activity =
        changes.length > 0
          ? await this.activity.record(tx, {
              workspaceId,
              projectId,
              issueId: issue.id,
              actorId,
              type: ActivityType.ISSUE_UPDATED,
              metadata: { changes },
            })
          : null;

      const notificationInputs = [] as Array<{
        userId: string;
        actorId: string;
        workspaceId: string;
        projectId: string;
        issueId: string;
        type: NotificationType;
        metadata?: Prisma.InputJsonValue;
      }>;

      const assigneeChanged =
        dto.assigneeId !== undefined && dto.assigneeId !== issue.assigneeId;
      const statusChanged =
        dto.status !== undefined && dto.status !== issue.status;

      if (assigneeChanged && updated.assigneeId) {
        notificationInputs.push({
          userId: updated.assigneeId,
          actorId,
          workspaceId,
          projectId,
          issueId: issue.id,
          type: NotificationType.ISSUE_ASSIGNED,
          metadata: { issueNumber: updated.number, title: updated.title },
        });
      }

      if (statusChanged) {
        const recipients = new Set<string>();
        if (updated.assigneeId) recipients.add(updated.assigneeId);
        recipients.add(updated.reporterId);
        for (const userId of recipients) {
          notificationInputs.push({
            userId,
            actorId,
            workspaceId,
            projectId,
            issueId: issue.id,
            type: NotificationType.ISSUE_STATUS_CHANGED,
            metadata: {
              issueNumber: updated.number,
              title: updated.title,
              from: issue.status,
              to: updated.status,
            },
          });
        }
      }

      const notifications = await this.notifications.recordMany(tx, notificationInputs);
      return { updated, activity, notifications };
    });

    this.realtime.emitIssueUpdated(projectId, updated);
    if (activity) {
      this.realtime.emitActivityCreated(projectId, activity);
    }
    for (const notification of notifications) {
      this.realtime.emitNotificationCreated(notification.userId, notification);
    }

    return updated;
  }

  async remove(
    workspaceId: string,
    projectId: string,
    issueId: string,
  ): Promise<void> {
    const issue = await this.getById(workspaceId, projectId, issueId);
    await this.prisma.issue.delete({ where: { id: issue.id } });
    this.realtime.emitIssueDeleted(projectId, issue.id);
  }

  private async getProjectOrThrow(workspaceId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, workspaceId },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    return project;
  }

  private async assertAssigneeIsMember(
    workspaceId: string,
    userId: string,
  ): Promise<string> {
    const member = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      select: { user: { select: { email: true } } },
    });

    if (!member) {
      throw new BadRequestException(
        "Assignee must be a member of this workspace",
      );
    }

    return member.user.email;
  }
}
