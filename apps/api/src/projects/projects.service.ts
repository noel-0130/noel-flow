import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(workspaceId: string, dto: CreateProjectDto) {
    const key = this.normalizeKey(dto.key);
    await this.ensureKeyAvailable(workspaceId, key);

    return this.prisma.project.create({
      data: {
        workspaceId,
        name: dto.name.trim(),
        key,
        description: dto.description?.trim() ?? null,
      },
    });
  }

  async list(workspaceId: string) {
    const projects = await this.prisma.project.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });
    const groups = await this.prisma.issue.groupBy({
      by: ['projectId', 'status'],
      where: { project: { workspaceId } },
      _count: true,
    });
    const totals = new Map<string, { issueCount: number; completedIssueCount: number }>();
    for (const group of groups) {
      const counts = totals.get(group.projectId) ?? { issueCount: 0, completedIssueCount: 0 };
      counts.issueCount += group._count;
      if (group.status === 'DONE') counts.completedIssueCount += group._count;
      totals.set(group.projectId, counts);
    }
    return projects.map((project) => ({
      ...project,
      ...(totals.get(project.id) ?? { issueCount: 0, completedIssueCount: 0 }),
    }));
  }

  async getById(workspaceId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, workspaceId },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  async update(
    workspaceId: string,
    projectId: string,
    dto: UpdateProjectDto,
  ) {
    const project = await this.getById(workspaceId, projectId);

    const data: { name?: string; key?: string; description?: string } = {};

    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }

    if (dto.description !== undefined) {
      data.description = dto.description.trim();
    }

    if (dto.key !== undefined) {
      const key = this.normalizeKey(dto.key);
      const conflict = await this.prisma.project.findFirst({
        where: { workspaceId, key, id: { not: project.id } },
        select: { id: true },
      });

      if (conflict) {
        throw new ConflictException(
          'Project key is already used in this workspace',
        );
      }

      data.key = key;
    }

    return this.prisma.project.update({ where: { id: project.id }, data });
  }

  async remove(workspaceId: string, projectId: string): Promise<void> {
    const project = await this.getById(workspaceId, projectId);
    await this.prisma.project.delete({ where: { id: project.id } });
  }

  private async ensureKeyAvailable(
    workspaceId: string,
    key: string,
  ): Promise<void> {
    const conflict = await this.prisma.project.findFirst({
      where: { workspaceId, key },
      select: { id: true },
    });

    if (conflict) {
      throw new ConflictException(
        'Project key is already used in this workspace',
      );
    }
  }

  private normalizeKey(key: string): string {
    return key.trim().toUpperCase();
  }
}
