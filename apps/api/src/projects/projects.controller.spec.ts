import { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspaceRole } from '@prisma/client';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { testUser, createTestApp } from '../testing/create-test-app';
import { WorkspaceMemberGuard } from '../workspaces/guards/workspace-member.guard';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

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

const projectsService = {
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

const authHeaders = { Authorization: 'Bearer token' };
const basePath = '/workspaces/ws_1/projects';

function setMemberRole(role: WorkspaceRole) {
  prisma.workspaceMember.findUnique.mockResolvedValue({
    ...memberRecord,
    role,
  });
}

describe('ProjectsController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();
    setMemberRole(WorkspaceRole.MEMBER);
    prisma.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
    projectsService.create.mockResolvedValue({ id: 'proj_1' });
    projectsService.list.mockResolvedValue([]);
    projectsService.getById.mockResolvedValue({ id: 'proj_1' });
    projectsService.update.mockResolvedValue({ id: 'proj_1' });
    projectsService.remove.mockResolvedValue(undefined);

    app = await createTestApp({
      controllers: [ProjectsController],
      providers: [
        { provide: ProjectsService, useValue: projectsService },
        { provide: PrismaService, useValue: prisma },
        WorkspaceMemberGuard,
        Reflector,
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST creates a project scoped to the workspace', async () => {
    const response = await request(app.getHttpServer())
      .post(basePath)
      .set(authHeaders)
      .send({ name: 'Platform', key: 'PLAT', description: 'Core' })
      .expect(201);

    expect(response.body).toEqual({ id: 'proj_1' });
    expect(projectsService.create).toHaveBeenCalledWith('ws_1', {
      name: 'Platform',
      key: 'PLAT',
      description: 'Core',
    });
  });

  it('POST rejects an invalid project key', async () => {
    await request(app.getHttpServer())
      .post(basePath)
      .set(authHeaders)
      .send({ name: 'Platform', key: '1' })
      .expect(400);

    expect(projectsService.create).not.toHaveBeenCalled();
  });

  it('GET lists projects for the workspace', async () => {
    await request(app.getHttpServer())
      .get(basePath)
      .set(authHeaders)
      .expect(200);

    expect(projectsService.list).toHaveBeenCalledWith('ws_1');
  });

  it('GET /:projectId delegates with both route parameters', async () => {
    await request(app.getHttpServer())
      .get(`${basePath}/proj_1`)
      .set(authHeaders)
      .expect(200);

    expect(projectsService.getById).toHaveBeenCalledWith('ws_1', 'proj_1');
  });

  it('PATCH /:projectId forwards the DTO', async () => {
    await request(app.getHttpServer())
      .patch(`${basePath}/proj_1`)
      .set(authHeaders)
      .send({ name: 'Platform v2' })
      .expect(200);

    expect(projectsService.update).toHaveBeenCalledWith('ws_1', 'proj_1', {
      name: 'Platform v2',
    });
  });

  it('DELETE /:projectId allows ADMIN and returns 204', async () => {
    setMemberRole(WorkspaceRole.ADMIN);

    await request(app.getHttpServer())
      .delete(`${basePath}/proj_1`)
      .set(authHeaders)
      .expect(204);

    expect(projectsService.remove).toHaveBeenCalledWith('ws_1', 'proj_1');
  });

  it('DELETE /:projectId blocks MEMBER role', async () => {
    await request(app.getHttpServer())
      .delete(`${basePath}/proj_1`)
      .set(authHeaders)
      .expect(403);

    expect(projectsService.remove).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown workspace', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    prisma.workspace.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/workspaces/missing/projects')
      .set(authHeaders)
      .expect(404);

    expect(projectsService.list).not.toHaveBeenCalled();
  });

  it('returns 403 for a non-member of an existing workspace', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get(basePath)
      .set(authHeaders)
      .expect(403);

    expect(projectsService.list).not.toHaveBeenCalled();
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get(basePath).expect(401);

    expect(projectsService.list).not.toHaveBeenCalled();
  });
});
