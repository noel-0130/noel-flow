import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { WorkspaceMember, WorkspaceRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddMemberDto } from './dto/add-member.dto';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';

const MEMBER_SELECT = {
  id: true,
  role: true,
  createdAt: true,
  user: { select: { id: true, email: true } },
} as const;

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateWorkspaceDto) {
    const name = dto.name.trim();
    const slug = await this.generateUniqueSlug(name);

    return this.prisma.workspace.create({
      data: {
        name,
        slug,
        ownerId: userId,
        members: { create: { userId, role: WorkspaceRole.OWNER } },
      },
    });
  }

  async listForUser(userId: string) {
    const workspaces = await this.prisma.workspace.findMany({
      where: { members: { some: { userId } } },
      orderBy: { createdAt: 'desc' },
      include: {
        members: { where: { userId }, select: { role: true } },
        _count: { select: { members: true, projects: true } },
      },
    });

    return workspaces.map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      ownerId: workspace.ownerId,
      role: workspace.members[0]?.role,
      memberCount: workspace._count.members,
      projectCount: workspace._count.projects,
      createdAt: workspace.createdAt,
      updatedAt: workspace.updatedAt,
    }));
  }

  async getById(workspaceId: string) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: { _count: { select: { members: true, projects: true } } },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    return workspace;
  }

  async update(workspaceId: string, dto: UpdateWorkspaceDto) {
    await this.ensureExists(workspaceId);

    const data: { name?: string; slug?: string } = {};

    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }

    if (dto.slug !== undefined) {
      const conflict = await this.prisma.workspace.findFirst({
        where: { slug: dto.slug, id: { not: workspaceId } },
        select: { id: true },
      });

      if (conflict) {
        throw new ConflictException('Workspace slug is already taken');
      }

      data.slug = dto.slug;
    }

    return this.prisma.workspace.update({ where: { id: workspaceId }, data });
  }

  async remove(workspaceId: string): Promise<void> {
    await this.ensureExists(workspaceId);
    await this.prisma.workspace.delete({ where: { id: workspaceId } });
  }

  async listMembers(workspaceId: string) {
    await this.ensureExists(workspaceId);

    return this.prisma.workspaceMember.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'asc' },
      select: MEMBER_SELECT,
    });
  }

  async addMember(
    workspaceId: string,
    actor: WorkspaceMember,
    dto: AddMemberDto,
  ) {
    const role = dto.role ?? WorkspaceRole.MEMBER;
    this.assertCanAssignRole(actor, role);

    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const existing = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: user.id } },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'User is already a member of this workspace',
      );
    }

    return this.prisma.workspaceMember.create({
      data: { workspaceId, userId: user.id, role },
      select: MEMBER_SELECT,
    });
  }

  async updateMemberRole(
    workspaceId: string,
    actor: WorkspaceMember,
    memberId: string,
    dto: UpdateMemberRoleDto,
  ) {
    const target = await this.getMemberOrThrow(workspaceId, memberId);
    this.assertCanManageTarget(actor, target, dto.role);

    return this.prisma.workspaceMember.update({
      where: { id: target.id },
      data: { role: dto.role },
      select: MEMBER_SELECT,
    });
  }

  async removeMember(
    workspaceId: string,
    actor: WorkspaceMember,
    memberId: string,
  ): Promise<void> {
    const target = await this.getMemberOrThrow(workspaceId, memberId);

    if (target.role === WorkspaceRole.OWNER) {
      throw new ForbiddenException('Cannot remove the workspace owner');
    }

    if (actor.role !== WorkspaceRole.OWNER && target.role === WorkspaceRole.ADMIN) {
      throw new ForbiddenException('Only the owner can remove an admin');
    }

    await this.prisma.workspaceMember.delete({ where: { id: target.id } });
  }

  private async getMemberOrThrow(
    workspaceId: string,
    memberId: string,
  ): Promise<WorkspaceMember> {
    const member = await this.prisma.workspaceMember.findFirst({
      where: { id: memberId, workspaceId },
    });

    if (!member) {
      throw new NotFoundException('Workspace member not found');
    }

    return member;
  }

  private assertCanAssignRole(
    actor: WorkspaceMember,
    role: WorkspaceRole,
  ): void {
    if (role === WorkspaceRole.ADMIN && actor.role !== WorkspaceRole.OWNER) {
      throw new ForbiddenException('Only the owner can assign the admin role');
    }
  }

  private assertCanManageTarget(
    actor: WorkspaceMember,
    target: WorkspaceMember,
    nextRole: WorkspaceRole,
  ): void {
    if (target.role === WorkspaceRole.OWNER) {
      throw new ForbiddenException('Cannot change the workspace owner role');
    }

    if (
      actor.role !== WorkspaceRole.OWNER &&
      (target.role === WorkspaceRole.ADMIN || nextRole === WorkspaceRole.ADMIN)
    ) {
      throw new ForbiddenException(
        'Only the owner can change the admin role',
      );
    }
  }

  private async ensureExists(workspaceId: string): Promise<void> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base = this.slugify(name);
    let slug = base;
    let suffix = 1;

    while (
      await this.prisma.workspace.findUnique({
        where: { slug },
        select: { id: true },
      })
    ) {
      suffix += 1;
      slug = `${base}-${suffix}`;
    }

    return slug;
  }

  private slugify(name: string): string {
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50)
      .replace(/-+$/g, '');

    return slug.length > 0 ? slug : 'workspace';
  }
}
