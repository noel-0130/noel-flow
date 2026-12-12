import { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspaceRole } from '@prisma/client';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { testUser, createTestApp } from '../testing/create-test-app';
import { WorkspaceMemberGuard } from './guards/workspace-member.guard';
import { WorkspacesController } from './workspaces.controller';
import { WorkspacesService } from './workspaces.service';

jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {},
}));

jest.mock('@nestjs/passport', () => ({
  AuthGuard: () =>
    class {
      canActivate() {
        return true;
      }
    },
}));

const workspacesService = {
  create: jest.fn(),
  listForUser: jest.fn(),
  getById: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
  listMembers: jest.fn(),
  addMember: jest.fn(),
  updateMemberRole: jest.fn(),
  removeMember: jest.fn(),
};

const prisma = {
  workspaceMember: { findUnique: jest.fn() },
  workspace: { findUnique: jest.fn() },
};

const memberRecord = {
  id: 'member_1',
  workspaceId: 'ws_1',
  userId: testUser.id,
  role: WorkspaceRole.MEMBER,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const authHeaders = { Authorization: 'Bearer token' };

function setMemberRole(role: WorkspaceRole) {
  prisma.workspaceMember.findUnique.mockResolvedValue({
    ...memberRecord,
    role,
  });
}

describe('WorkspacesController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();
    setMemberRole(WorkspaceRole.MEMBER);
    prisma.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
    workspacesService.create.mockResolvedValue({ id: 'ws_1' });
    workspacesService.listForUser.mockResolvedValue([]);
    workspacesService.getById.mockResolvedValue({ id: 'ws_1' });
    workspacesService.update.mockResolvedValue({ id: 'ws_1' });
    workspacesService.remove.mockResolvedValue(undefined);
    workspacesService.listMembers.mockResolvedValue([]);
    workspacesService.addMember.mockResolvedValue({ id: 'member_2' });
    workspacesService.updateMemberRole.mockResolvedValue({ id: 'member_2' });
    workspacesService.removeMember.mockResolvedValue(undefined);

    app = await createTestApp({
      controllers: [WorkspacesController],
      providers: [
        { provide: WorkspacesService, useValue: workspacesService },
        { provide: PrismaService, useValue: prisma },
        WorkspaceMemberGuard,
        Reflector,
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /workspaces creates a workspace for the authenticated user', async () => {
    const response = await request(app.getHttpServer())
      .post('/workspaces')
      .set(authHeaders)
      .send({ name: 'Acme' })
      .expect(201);

    expect(response.body).toEqual({ id: 'ws_1' });
    expect(workspacesService.create).toHaveBeenCalledWith(testUser.id, {
      name: 'Acme',
    });
  });

  it('GET /workspaces lists only the authenticated user workspaces', async () => {
    await request(app.getHttpServer())
      .get('/workspaces')
      .set(authHeaders)
      .expect(200);

    expect(workspacesService.listForUser).toHaveBeenCalledWith(testUser.id);
  });

  it('GET /workspaces/:id delegates to the service for members', async () => {
    const response = await request(app.getHttpServer())
      .get('/workspaces/ws_1')
      .set(authHeaders)
      .expect(200);

    expect(response.body).toEqual({ id: 'ws_1' });
    expect(workspacesService.getById).toHaveBeenCalledWith('ws_1');
  });

  it('PATCH /workspaces/:id allows ADMIN members', async () => {
    setMemberRole(WorkspaceRole.ADMIN);

    await request(app.getHttpServer())
      .patch('/workspaces/ws_1')
      .set(authHeaders)
      .send({ name: 'Acme Renamed', slug: 'acme-renamed' })
      .expect(200);

    expect(workspacesService.update).toHaveBeenCalledWith('ws_1', {
      name: 'Acme Renamed',
      slug: 'acme-renamed',
    });
  });

  it('PATCH /workspaces/:id blocks MEMBER role', async () => {
    await request(app.getHttpServer())
      .patch('/workspaces/ws_1')
      .set(authHeaders)
      .send({ name: 'Acme Renamed' })
      .expect(403);

    expect(workspacesService.update).not.toHaveBeenCalled();
  });

  it('PATCH /workspaces/:id rejects an invalid slug', async () => {
    setMemberRole(WorkspaceRole.ADMIN);

    await request(app.getHttpServer())
      .patch('/workspaces/ws_1')
      .set(authHeaders)
      .send({ slug: 'Not A Slug' })
      .expect(400);

    expect(workspacesService.update).not.toHaveBeenCalled();
  });

  it('DELETE /workspaces/:id allows OWNER and returns 204', async () => {
    setMemberRole(WorkspaceRole.OWNER);

    await request(app.getHttpServer())
      .delete('/workspaces/ws_1')
      .set(authHeaders)
      .expect(204);

    expect(workspacesService.remove).toHaveBeenCalledWith('ws_1');
  });

  it('DELETE /workspaces/:id blocks ADMIN role', async () => {
    setMemberRole(WorkspaceRole.ADMIN);

    await request(app.getHttpServer())
      .delete('/workspaces/ws_1')
      .set(authHeaders)
      .expect(403);

    expect(workspacesService.remove).not.toHaveBeenCalled();
  });

  it('GET /workspaces/:id/members lists members', async () => {
    await request(app.getHttpServer())
      .get('/workspaces/ws_1/members')
      .set(authHeaders)
      .expect(200);

    expect(workspacesService.listMembers).toHaveBeenCalledWith('ws_1');
  });

  it('POST /workspaces/:id/members forwards the acting member and DTO', async () => {
    setMemberRole(WorkspaceRole.ADMIN);

    await request(app.getHttpServer())
      .post('/workspaces/ws_1/members')
      .set(authHeaders)
      .send({ email: 'new@example.com', role: WorkspaceRole.MEMBER })
      .expect(201);

    expect(workspacesService.addMember).toHaveBeenCalledWith(
      'ws_1',
      expect.objectContaining({
        id: 'member_1',
        role: WorkspaceRole.ADMIN,
      }),
      { email: 'new@example.com', role: WorkspaceRole.MEMBER },
    );
  });

  it('POST /workspaces/:id/members rejects invalid input', async () => {
    setMemberRole(WorkspaceRole.ADMIN);

    await request(app.getHttpServer())
      .post('/workspaces/ws_1/members')
      .set(authHeaders)
      .send({ email: 'not-an-email', role: WorkspaceRole.OWNER })
      .expect(400);

    expect(workspacesService.addMember).not.toHaveBeenCalled();
  });

  it('PATCH /workspaces/:id/members/:memberId forwards the acting member and role', async () => {
    setMemberRole(WorkspaceRole.ADMIN);

    await request(app.getHttpServer())
      .patch('/workspaces/ws_1/members/member_2')
      .set(authHeaders)
      .send({ role: WorkspaceRole.ADMIN })
      .expect(200);

    expect(workspacesService.updateMemberRole).toHaveBeenCalledWith(
      'ws_1',
      expect.objectContaining({ id: 'member_1' }),
      'member_2',
      { role: WorkspaceRole.ADMIN },
    );
  });

  it('PATCH /workspaces/:id/members/:memberId rejects an OWNER role assignment', async () => {
    setMemberRole(WorkspaceRole.ADMIN);

    await request(app.getHttpServer())
      .patch('/workspaces/ws_1/members/member_2')
      .set(authHeaders)
      .send({ role: WorkspaceRole.OWNER })
      .expect(400);

    expect(workspacesService.updateMemberRole).not.toHaveBeenCalled();
  });

  it('DELETE /workspaces/:id/members/:memberId allows ADMIN and returns 204', async () => {
    setMemberRole(WorkspaceRole.ADMIN);

    await request(app.getHttpServer())
      .delete('/workspaces/ws_1/members/member_2')
      .set(authHeaders)
      .expect(204);

    expect(workspacesService.removeMember).toHaveBeenCalledWith(
      'ws_1',
      expect.objectContaining({ id: 'member_1' }),
      'member_2',
    );
  });

  it('DELETE /workspaces/:id/members/:memberId blocks MEMBER role', async () => {
    await request(app.getHttpServer())
      .delete('/workspaces/ws_1/members/member_2')
      .set(authHeaders)
      .expect(403);

    expect(workspacesService.removeMember).not.toHaveBeenCalled();
  });

  it('returns 404 when the workspace does not exist', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    prisma.workspace.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/workspaces/missing')
      .set(authHeaders)
      .expect(404);

    expect(workspacesService.getById).not.toHaveBeenCalled();
  });

  it('rejects an empty workspace name', async () => {
    await request(app.getHttpServer())
      .post('/workspaces')
      .set(authHeaders)
      .send({ name: '' })
      .expect(400);

    expect(workspacesService.create).not.toHaveBeenCalled();
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get('/workspaces').expect(401);

    expect(workspacesService.listForUser).not.toHaveBeenCalled();
  });
});
