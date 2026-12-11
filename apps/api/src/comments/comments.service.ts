import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ActivityType, NotificationType, WorkspaceRole } from "@prisma/client";
import { ActivityService } from "../activity/activity.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { CreateCommentDto } from "./dto/create-comment.dto";
import { ListCommentsQueryDto } from "./dto/list-comments-query.dto";
import { UpdateCommentDto } from "./dto/update-comment.dto";

const COMMENT_INCLUDE = {
  author: { select: { id: true, email: true } },
} as const;

const EXCERPT_LIMIT = 200;

function excerpt(body: string): string {
  return body.length > EXCERPT_LIMIT
    ? `${body.slice(0, EXCERPT_LIMIT)}…`
    : body;
}

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly activity: ActivityService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(
    workspaceId: string,
    projectId: string,
    issueId: string,
    query: ListCommentsQueryDto,
  ) {
    const issue = await this.getIssueOrThrow(workspaceId, projectId, issueId);

    const take = query.take ?? 50;
    const skip = query.skip ?? 0;
    const where = { issueId: issue.id };

    const [items, total] = await Promise.all([
      this.prisma.comment.findMany({
        where,
        orderBy: { createdAt: "asc" },
        take,
        skip,
        include: COMMENT_INCLUDE,
      }),
      this.prisma.comment.count({ where }),
    ]);

    return { items, total, take, skip };
  }

  async create(
    workspaceId: string,
    projectId: string,
    issueId: string,
    authorId: string,
    dto: CreateCommentDto,
  ) {
    const issue = await this.getIssueOrThrow(workspaceId, projectId, issueId);
    const body = this.normalizeBody(dto.body);

    const { comment, activity, notifications } = await this.prisma.$transaction(async (tx) => {
      const comment = await tx.comment.create({
        data: { issueId: issue.id, authorId, body },
        include: COMMENT_INCLUDE,
      });

      const activity = await this.activity.record(tx, {
        workspaceId,
        projectId,
        issueId: issue.id,
        actorId: authorId,
        type: ActivityType.COMMENT_CREATED,
        metadata: { commentId: comment.id, excerpt: excerpt(comment.body) },
      });

      const recipients = new Set<string>();
      if (issue.reporterId) recipients.add(issue.reporterId);
      if (issue.assigneeId) recipients.add(issue.assigneeId);

      const notifications = await this.notifications.recordMany(
        tx,
        [...recipients].map((userId) => ({
          userId,
          actorId: authorId,
          workspaceId,
          projectId,
          issueId: issue.id,
          type: NotificationType.COMMENT_CREATED,
          metadata: {
            commentId: comment.id,
            excerpt: excerpt(comment.body),
            issueNumber: issue.number,
            title: issue.title,
          },
        })),
      );

      return { comment, activity, notifications };
    });

    this.realtime.emitCommentCreated(projectId, issue.id, comment);
    this.realtime.emitActivityCreated(projectId, activity);
    for (const notification of notifications) {
      this.realtime.emitNotificationCreated(notification.userId, notification);
    }
    return comment;
  }

  async update(
    workspaceId: string,
    projectId: string,
    issueId: string,
    commentId: string,
    userId: string,
    dto: UpdateCommentDto,
  ) {
    const issue = await this.getIssueOrThrow(workspaceId, projectId, issueId);
    const comment = await this.getCommentOrThrow(issue.id, commentId);

    if (comment.authorId !== userId) {
      throw new ForbiddenException(
        "Only the comment author can edit this comment",
      );
    }

    const body = this.normalizeBody(dto.body);
    const { updated, activity } = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.comment.update({
        where: { id: comment.id },
        data: { body },
        include: COMMENT_INCLUDE,
      });

      const activity =
        body !== comment.body
          ? await this.activity.record(tx, {
              workspaceId,
              projectId,
              issueId: issue.id,
              actorId: userId,
              type: ActivityType.COMMENT_UPDATED,
              metadata: { commentId: comment.id, excerpt: excerpt(body) },
            })
          : null;

      return { updated, activity };
    });

    this.realtime.emitCommentUpdated(projectId, issue.id, updated);
    if (activity) {
      this.realtime.emitActivityCreated(projectId, activity);
    }
    return updated;
  }

  async remove(
    workspaceId: string,
    projectId: string,
    issueId: string,
    commentId: string,
    requesterId: string,
    requesterRole: WorkspaceRole,
  ): Promise<void> {
    const issue = await this.getIssueOrThrow(workspaceId, projectId, issueId);
    const comment = await this.getCommentOrThrow(issue.id, commentId);

    const canModerate =
      requesterRole === WorkspaceRole.OWNER ||
      requesterRole === WorkspaceRole.ADMIN;
    if (comment.authorId !== requesterId && !canModerate) {
      throw new ForbiddenException("You cannot delete this comment");
    }

    const activity = await this.prisma.$transaction(async (tx) => {
      await tx.comment.delete({ where: { id: comment.id } });

      return this.activity.record(tx, {
        workspaceId,
        projectId,
        issueId: issue.id,
        actorId: requesterId,
        type: ActivityType.COMMENT_DELETED,
        metadata: {
          commentId: comment.id,
          excerpt: excerpt(comment.body),
        },
      });
    });

    this.realtime.emitCommentDeleted(projectId, issue.id, comment.id);
    this.realtime.emitActivityCreated(projectId, activity);
  }

  private normalizeBody(body: string): string {
    const trimmed = body.trim();
    if (!trimmed) {
      throw new BadRequestException("Comment body cannot be empty");
    }
    return trimmed;
  }

  private async getIssueOrThrow(
    workspaceId: string,
    projectId: string,
    issueId: string,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, workspaceId },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    const issue = await this.prisma.issue.findFirst({
      where: { id: issueId, projectId },
      select: { id: true, reporterId: true, assigneeId: true, number: true, title: true },
    });

    if (!issue) {
      throw new NotFoundException("Issue not found");
    }

    return issue;
  }

  private async getCommentOrThrow(issueId: string, commentId: string) {
    const comment = await this.prisma.comment.findFirst({
      where: { id: commentId, issueId },
      select: { id: true, authorId: true, body: true },
    });

    if (!comment) {
      throw new NotFoundException("Comment not found");
    }

    return comment;
  }
}
