import { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ActivityType, WorkspaceRole } from '@prisma/client';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { testUser, createTestApp } from '../testing/create-test-app';
import { WorkspaceMemberGuard } from '../workspaces/guards/workspace-member.guard';
import { ActivityController } from './activity.controller';
import { ActivityService } from './activity.service';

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

const activityService = {
  list: jest.fn(),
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
const basePath = '/workspaces/ws_1/projects/proj_1';

describe('ActivityController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.workspaceMember.findUnique.mockResolvedValue(memberRecord);
    prisma.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
    activityService.list.mockResolvedValue({ items: [], total: 0 });

    app = await createTestApp({
      controllers: [ActivityController],
      providers: [
        { provide: ActivityService, useValue: activityService },
        { provide: PrismaService, useValue: prisma },
        WorkspaceMemberGuard,
        Reflector,
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /activity forwards the route context and query filters', async () => {
    await request(app.getHttpServer())
      .get(
        `${basePath}/activity?take=5&skip=2&type=${ActivityType.ISSUE_CREATED}`,
      )
      .set(authHeaders)
      .expect(200);

    expect(activityService.list).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      expect.objectContaining({
        take: 5,
        skip: 2,
        type: ActivityType.ISSUE_CREATED,
      }),
    );
  });

  it('GET /activity rejects an unknown activity type', async () => {
    await request(app.getHttpServer())
      .get(`${basePath}/activity?type=NOT_A_TYPE`)
      .set(authHeaders)
      .expect(400);

    expect(activityService.list).not.toHaveBeenCalled();
  });

  it('GET /activity rejects an out-of-range take value', async () => {
    await request(app.getHttpServer())
      .get(`${basePath}/activity?take=101`)
      .set(authHeaders)
      .expect(400);

    expect(activityService.list).not.toHaveBeenCalled();
  });

  it('GET /issues/:issueId/activity forwards the issue id', async () => {
    await request(app.getHttpServer())
      .get(`${basePath}/issues/issue_1/activity?take=10`)
      .set(authHeaders)
      .expect(200);

    expect(activityService.list).toHaveBeenCalledWith(
      'ws_1',
      'proj_1',
      expect.objectContaining({ take: 10 }),
      'issue_1',
    );
  });

  it('returns 404 for an unknown workspace', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    prisma.workspace.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/workspaces/missing/projects/proj_1/activity')
      .set(authHeaders)
      .expect(404);

    expect(activityService.list).not.toHaveBeenCalled();
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get(`${basePath}/activity`).expect(401);

    expect(activityService.list).not.toHaveBeenCalled();
  });
});
