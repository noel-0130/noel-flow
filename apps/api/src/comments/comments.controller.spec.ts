import { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspaceRole } from '@prisma/client';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { testUser, createTestApp } from '../testing/create-test-app';
import { WorkspaceMemberGuard } from '../workspaces/guards/workspace-member.guard';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';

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

const commentsService = {
  list: jest.fn(),
  create: jest.fn(),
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

const authHeaders = { Authorization: 'Bearer token' };
const basePath =
  '/workspaces/ws_1/projects/proj_1/issues/issue_1/comments';

function setMemberRole(role: WorkspaceRole) {
  prisma.workspaceMember.findUnique.mockResolvedValue({
    ...memberRecord,
    role,
  });
}

describe('CommentsController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();
    setMemberRole(WorkspaceRole.MEMBER);
    prisma.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
    commentsService.list.mockResolvedValue({ items: [], total: 0 });
    commentsService.create.mockResolvedValue({ id: 'comment_1' });
    commentsService.update.mockResolvedValue({ id: 'comment_1' });
    commentsService.remove.mockResolvedValue(undefined);

    app = await createTestApp({
      controllers: [CommentsController],
      providers: [
        { provide: CommentsService, useValue: commentsService },
        { provide: PrismaService, useValue: prisma },
        WorkspaceMemberGuard,
        Reflector,
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET parses pagination and forwards the route context', async () => {
    await request(app.getHttpServer())
      .get(`${basePath}?take=10&skip=5`)
      .set(authHeaders)
      .expect(200);

    expect(commentsService.list).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      'issue_1',
      expect.objectContaining({ take: 10, skip: 5 }),
    );
  });

  it('GET rejects an out-of-range take value', async () => {
    await request(app.getHttpServer())
      .get(`${basePath}?take=101`)
      .set(authHeaders)
      .expect(400);

    expect(commentsService.list).not.toHaveBeenCalled();
  });

  it('POST creates a comment for the authenticated user', async () => {
    const response = await request(app.getHttpServer())
      .post(basePath)
      .set(authHeaders)
      .send({ body: 'Looks good' })
      .expect(201);

    expect(response.body).toEqual({ id: 'comment_1' });
    expect(commentsService.create).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      'issue_1',
      testUser.id,
      { body: 'Looks good' },
    );
  });

  it('POST rejects an empty comment body', async () => {
    await request(app.getHttpServer())
      .post(basePath)
      .set(authHeaders)
      .send({ body: '' })
      .expect(400);

    expect(commentsService.create).not.toHaveBeenCalled();
  });

  it('PATCH /:commentId forwards the authenticated user and body', async () => {
    await request(app.getHttpServer())
      .patch(`${basePath}/comment_1`)
      .set(authHeaders)
      .send({ body: 'Updated' })
      .expect(200);

    expect(commentsService.update).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      'issue_1',
      'comment_1',
      testUser.id,
      { body: 'Updated' },
    );
  });

  it('DELETE /:commentId forwards the requester role from the guard', async () => {
    setMemberRole(WorkspaceRole.MEMBER);

    await request(app.getHttpServer())
      .delete(`${basePath}/comment_1`)
      .set(authHeaders)
      .expect(204);

    expect(commentsService.remove).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      'issue_1',
      'comment_1',
      testUser.id,
      WorkspaceRole.MEMBER,
    );
  });

  it('DELETE /:commentId forwards an OWNER role for moderation', async () => {
    setMemberRole(WorkspaceRole.OWNER);

    await request(app.getHttpServer())
      .delete(`${basePath}/comment_1`)
      .set(authHeaders)
      .expect(204);

    expect(commentsService.remove).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      'issue_1',
      'comment_1',
      testUser.id,
      WorkspaceRole.OWNER,
    );
  });

  it('returns 404 for an unknown workspace', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    prisma.workspace.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/workspaces/missing/projects/proj_1/issues/issue_1/comments')
      .set(authHeaders)
      .expect(404);

    expect(commentsService.list).not.toHaveBeenCalled();
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get(basePath).expect(401);

    expect(commentsService.list).not.toHaveBeenCalled();
  });
});
