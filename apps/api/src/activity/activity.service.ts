import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ActivityInput } from "./activity.types";
import { ListActivityQueryDto } from "./dto/list-activity-query.dto";

const ACTIVITY_INCLUDE = {
  actor: { select: { id: true, email: true } },
} as const;

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async record(client: Prisma.TransactionClient, input: ActivityInput) {
    return client.activity.create({
      data: {
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        issueId: input.issueId,
        actorId: input.actorId,
        type: input.type,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
      include: ACTIVITY_INCLUDE,
    });
  }

  async list(
    workspaceId: string,
    projectId: string,
    query: ListActivityQueryDto,
    issueId?: string,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, workspaceId },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    if (issueId) {
      const issue = await this.prisma.issue.findFirst({
        where: { id: issueId, projectId },
        select: { id: true },
      });

      if (!issue) {
        throw new NotFoundException("Issue not found");
      }
    }

    const take = query.take ?? 50;
    const skip = query.skip ?? 0;
    const where: Prisma.ActivityWhereInput = { workspaceId, projectId };
    if (issueId) where.issueId = issueId;
    if (query.type) where.type = query.type;

    const [items, total] = await Promise.all([
      this.prisma.activity.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take,
        skip,
        include: ACTIVITY_INCLUDE,
      }),
      this.prisma.activity.count({ where }),
    ]);

    return { items, total, take, skip };
  }
}
