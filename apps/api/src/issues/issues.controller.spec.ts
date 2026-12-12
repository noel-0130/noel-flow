import { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspaceRole } from '@prisma/client';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { testUser, createTestApp } from '../testing/create-test-app';
import { WorkspaceMemberGuard } from '../workspaces/guards/workspace-member.guard';
import { IssuesController } from './issues.controller';
import { IssuesService } from './issues.service';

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

const issuesService = {
  create: jest.fn(),
  list: jest.fn(),
  getById: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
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

const memberHeaders = { Authorization: 'Bearer token' };

describe('IssuesController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.workspaceMember.findUnique.mockResolvedValue(memberRecord);
    prisma.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
    issuesService.list.mockResolvedValue({ items: [], total: 0 });
    issuesService.getById.mockResolvedValue({ id: 'issue_1' });
    issuesService.create.mockResolvedValue({ id: 'issue_1' });
    issuesService.update.mockResolvedValue({ id: 'issue_1' });
    issuesService.remove.mockResolvedValue(undefined);

    app = await createTestApp({
      controllers: [IssuesController],
      providers: [
        { provide: IssuesService, useValue: issuesService },
        { provide: PrismaService, useValue: prisma },
        WorkspaceMemberGuard,
        Reflector,
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST creates an issue for the authenticated member', async () => {
    const response = await request(app.getHttpServer())
      .post('/workspaces/ws_1/projects/proj_1/issues')
      .set(memberHeaders)
      .send({ title: 'Fix login', status: 'IN_PROGRESS' })
      .expect(201);

    expect(response.body).toEqual({ id: 'issue_1' });
    expect(issuesService.create).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      testUser.id,
      expect.objectContaining({ title: 'Fix login', status: 'IN_PROGRESS' }),
    );
  });

  it('GET parses status and pagination query parameters', async () => {
    await request(app.getHttpServer())
      .get(
        '/workspaces/ws_1/projects/proj_1/issues?status=IN_PROGRESS&take=2&skip=1',
      )
      .set(memberHeaders)
      .expect(200);

    expect(issuesService.list).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      expect.objectContaining({ status: 'IN_PROGRESS', take: 2, skip: 1 }),
    );
  });

  it('GET /:issueId delegates with the scoped route parameters', async () => {
    await request(app.getHttpServer())
      .get('/workspaces/ws_1/projects/proj_1/issues/issue_1')
      .set(memberHeaders)
      .expect(200);

    expect(issuesService.getById).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      'issue_1',
    );
  });

  it('PATCH /:issueId forwards the authenticated user and updates', async () => {
    await request(app.getHttpServer())
      .patch('/workspaces/ws_1/projects/proj_1/issues/issue_1')
      .set(memberHeaders)
      .send({ status: 'DONE' })
      .expect(200);

    expect(issuesService.update).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      'issue_1',
      testUser.id,
      expect.objectContaining({ status: 'DONE' }),
    );
  });

  it('rejects an invalid create payload', async () => {
    await request(app.getHttpServer())
      .post('/workspaces/ws_1/projects/proj_1/issues')
      .set(memberHeaders)
      .send({ title: '', status: 'NOT_A_STATUS' })
      .expect(400);

    expect(issuesService.create).not.toHaveBeenCalled();
  });

  it('allows OWNER/ADMIN members to delete an issue', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({
      ...memberRecord,
      role: WorkspaceRole.OWNER,
    });

    await request(app.getHttpServer())
      .delete('/workspaces/ws_1/projects/proj_1/issues/issue_1')
      .set(memberHeaders)
      .expect(204);

    expect(issuesService.remove).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      'issue_1',
    );
  });

  it('blocks MEMBER role from deleting an issue', async () => {
    await request(app.getHttpServer())
      .delete('/workspaces/ws_1/projects/proj_1/issues/issue_1')
      .set(memberHeaders)
      .expect(403);

    expect(issuesService.remove).not.toHaveBeenCalled();
  });

  it('blocks a non-member from an existing workspace', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/workspaces/ws_1/projects/proj_1/issues/issue_1')
      .set(memberHeaders)
      .expect(403);

    expect(issuesService.getById).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown workspace', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    prisma.workspace.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/workspaces/missing/projects/proj_1/issues/issue_1')
      .set(memberHeaders)
      .expect(404);

    expect(issuesService.getById).not.toHaveBeenCalled();
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .get('/workspaces/ws_1/projects/proj_1/issues')
      .expect(401);

    expect(issuesService.list).not.toHaveBeenCalled();
  });
});
