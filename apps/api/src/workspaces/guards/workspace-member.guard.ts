import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { WorkspaceMember, WorkspaceRole } from '@prisma/client';
import { AuthUser } from '../../auth/types/auth-user.type';
import { PrismaService } from '../../prisma/prisma.service';
import { WORKSPACE_ROLES_KEY } from '../decorators/workspace-roles.decorator';

interface RequestWithContext {
  user?: AuthUser;
  workspaceMember?: WorkspaceMember;
  params: Record<string, string | undefined>;
}

@Injectable()
export class WorkspaceMemberGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const workspaceId = request.params.workspaceId;
    const user = request.user;

    if (!workspaceId) {
      throw new NotFoundException('Workspace not found');
    }

    if (!user) {
      throw new UnauthorizedException();
    }

    const member = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: user.id } },
    });

    if (!member) {
      const workspace = await this.prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { id: true },
      });

      if (!workspace) {
        throw new NotFoundException('Workspace not found');
      }

      throw new ForbiddenException('You are not a member of this workspace');
    }

    request.workspaceMember = member;

    const requiredRoles = this.reflector.getAllAndOverride<WorkspaceRole[]>(
      WORKSPACE_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (
      requiredRoles &&
      requiredRoles.length > 0 &&
      !requiredRoles.includes(member.role)
    ) {
      throw new ForbiddenException('Insufficient workspace permissions');
    }

    return true;
  }
}
