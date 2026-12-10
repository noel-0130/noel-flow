import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspaceRole } from '@prisma/client';
import { AuthUser } from '../../auth/types/auth-user.type';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspaceMemberGuard } from './workspace-member.guard';

const user: AuthUser = {
  id: 'user_1',
  email: 'jane@example.com',
  role: 'USER',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

const memberRecord = {
  id: 'member_1',
  workspaceId: 'ws_1',
  userId: 'user_1',
  role: WorkspaceRole.MEMBER,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

function createContext(params: Record<string, string>, reqUser?: AuthUser) {
  const request: {
    user?: AuthUser;
    params: Record<string, string>;
    workspaceMember?: unknown;
  } = { user: reqUser, params };

  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;

  return { context, request };
}

function createGuard(requiredRoles?: WorkspaceRole[]): {
  guard: WorkspaceMemberGuard;
  prisma: {
    workspaceMember: { findUnique: jest.Mock };
    workspace: { findUnique: jest.Mock };
  };
} {
  const prisma = {
    workspaceMember: { findUnique: jest.fn() },
    workspace: { findUnique: jest.fn() },
  };
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(requiredRoles),
  } as unknown as Reflector;

  const guard = new WorkspaceMemberGuard(
    prisma as unknown as PrismaService,
    reflector,
  );

  return { guard, prisma };
}

describe('WorkspaceMemberGuard', () => {
  it('allows an existing member and attaches the membership', async () => {
    const { guard, prisma } = createGuard();
    prisma.workspaceMember.findUnique.mockResolvedValue(memberRecord);
    const { context, request } = createContext({ workspaceId: 'ws_1' }, user);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.workspaceMember).toEqual(memberRecord);
  });

  it('throws ForbiddenException for a non-member of an existing workspace', async () => {
    const { guard, prisma } = createGuard();
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    prisma.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
    const { context } = createContext({ workspaceId: 'ws_1' }, user);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('throws NotFoundException for an unknown workspace', async () => {
    const { guard, prisma } = createGuard();
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    prisma.workspace.findUnique.mockResolvedValue(null);
    const { context } = createContext({ workspaceId: 'missing' }, user);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws ForbiddenException when the member lacks the required role', async () => {
    const { guard, prisma } = createGuard([WorkspaceRole.OWNER]);
    prisma.workspaceMember.findUnique.mockResolvedValue(memberRecord);
    const { context } = createContext({ workspaceId: 'ws_1' }, user);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('allows a member holding a required role', async () => {
    const { guard, prisma } = createGuard([WorkspaceRole.OWNER]);
    prisma.workspaceMember.findUnique.mockResolvedValue({
      ...memberRecord,
      role: WorkspaceRole.OWNER,
    });
    const { context } = createContext({ workspaceId: 'ws_1' }, user);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('throws UnauthorizedException when there is no authenticated user', async () => {
    const { guard } = createGuard();
    const { context } = createContext({ workspaceId: 'ws_1' });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('throws NotFoundException when workspaceId is missing', async () => {
    const { guard } = createGuard();
    const { context } = createContext({}, user);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
