import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IssuePriority,
  IssueStatus,
  IssueType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CreateIssueDto } from './dto/create-issue.dto';
import { ListIssuesQueryDto } from './dto/list-issues-query.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';

const ISSUE_INCLUDE = {
  reporter: { select: { id: true, email: true } },
  assignee: { select: { id: true, email: true } },
} as const;

@Injectable()
export class IssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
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

    const issue = await this.prisma.$transaction(async (tx) => {
      const project = await tx.project.update({
        where: { id: projectId },
        data: { issueCounter: { increment: 1 } },
        select: { issueCounter: true },
      });

      return tx.issue.create({
        data: {
          projectId,
          number: project.issueCounter,
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
          status: dto.status ?? IssueStatus.BACKLOG,
          priority: dto.priority ?? IssuePriority.MEDIUM,
          type: dto.type ?? IssueType.TASK,
          reporterId,
          assigneeId: dto.assigneeId ?? null,
        },
        include: ISSUE_INCLUDE,
      });
    });

    this.realtime.emitIssueCreated(projectId, issue);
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
    if (search) where.title = { contains: search, mode: 'insensitive' };

    const take = query.take ?? 50;
    const skip = query.skip ?? 0;

    const [items, total] = await Promise.all([
      this.prisma.issue.findMany({
        where,
        orderBy: { createdAt: 'desc' },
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
      throw new NotFoundException('Issue not found');
    }

    return issue;
  }

  async update(
    workspaceId: string,
    projectId: string,
    issueId: string,
    dto: UpdateIssueDto,
  ) {
    const issue = await this.getById(workspaceId, projectId, issueId);

    if (dto.assigneeId !== undefined && dto.assigneeId !== null) {
      await this.assertAssigneeIsMember(workspaceId, dto.assigneeId);
    }

    const data: Prisma.IssueUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.description !== undefined) {
      data.description = dto.description.trim() || null;
    }
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.priority !== undefined) data.priority = dto.priority;
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.assigneeId !== undefined) {
      data.assignee =
        dto.assigneeId === null
          ? { disconnect: true }
          : { connect: { id: dto.assigneeId } };
    }

    const updated = await this.prisma.issue.update({
      where: { id: issue.id },
      data,
      include: ISSUE_INCLUDE,
    });

    this.realtime.emitIssueUpdated(projectId, updated);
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
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  private async assertAssigneeIsMember(workspaceId: string, userId: string) {
    const member = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      select: { id: true },
    });

    if (!member) {
      throw new BadRequestException(
        'Assignee must be a member of this workspace',
      );
    }
  }
}
