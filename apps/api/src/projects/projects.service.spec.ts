import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from './projects.service';

const prismaMock = {
  issue: { groupBy: jest.fn() },
  project: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const projectRecord = {
  id: 'proj_1',
  workspaceId: 'ws_1',
  name: 'DevFlow',
  key: 'DEV',
  description: null,
  createdAt,
  updatedAt: createdAt,
};

describe('ProjectsService', () => {
  let service: ProjectsService;

  beforeEach(() => {
    service = new ProjectsService(prismaMock as unknown as PrismaService);
  });

  describe('create', () => {
    it('normalizes the key and creates the project', async () => {
      prismaMock.project.findFirst.mockResolvedValue(null);
      prismaMock.project.create.mockResolvedValue(projectRecord);

      await service.create('ws_1', {
        name: ' DevFlow ',
        key: 'dev',
        description: ' Planning ',
      });

      expect(prismaMock.project.findFirst).toHaveBeenCalledWith({
        where: { workspaceId: 'ws_1', key: 'DEV' },
        select: { id: true },
      });
      expect(prismaMock.project.create).toHaveBeenCalledWith({
        data: {
          workspaceId: 'ws_1',
          name: 'DevFlow',
          key: 'DEV',
          description: 'Planning',
        },
      });
    });

    it('rejects a duplicate key in the workspace', async () => {
      prismaMock.project.findFirst.mockResolvedValue({ id: 'proj_2' });

      await expect(
        service.create('ws_1', { name: 'Other', key: 'DEV' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prismaMock.project.create).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it('lists projects in the workspace', async () => {
      prismaMock.project.findMany.mockResolvedValue([projectRecord, { ...projectRecord, id: 'empty' }]);
      prismaMock.issue.groupBy.mockResolvedValue([
        { projectId: 'proj_1', status: 'DONE', _count: 2 },
        { projectId: 'proj_1', status: 'TODO', _count: 3 },
      ]);
      await expect(service.list('ws_1')).resolves.toMatchObject([
        { id: 'proj_1', issueCount: 5, completedIssueCount: 2 },
        { id: 'empty', issueCount: 0, completedIssueCount: 0 },
      ]);
      expect(prismaMock.project.findMany).toHaveBeenCalledWith({
        where: { workspaceId: 'ws_1' },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('getById', () => {
    it('throws NotFoundException when the project is not in the workspace', async () => {
      prismaMock.project.findFirst.mockResolvedValue(null);

      await expect(
        service.getById('ws_1', 'missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('update', () => {
    it('updates the name', async () => {
      prismaMock.project.findFirst.mockResolvedValue(projectRecord);
      prismaMock.project.update.mockResolvedValue({
        ...projectRecord,
        name: 'Renamed',
      });

      await service.update('ws_1', 'proj_1', { name: 'Renamed' });

      expect(prismaMock.project.update).toHaveBeenCalledWith({
        where: { id: 'proj_1' },
        data: { name: 'Renamed' },
      });
    });

    it('rejects a key already used by another project', async () => {
      prismaMock.project.findFirst
        .mockResolvedValueOnce(projectRecord)
        .mockResolvedValueOnce({ id: 'proj_2' });

      await expect(
        service.update('ws_1', 'proj_1', { key: 'OPS' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prismaMock.project.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes an existing project', async () => {
      prismaMock.project.findFirst.mockResolvedValue(projectRecord);
      prismaMock.project.delete.mockResolvedValue(projectRecord);

      await service.remove('ws_1', 'proj_1');

      expect(prismaMock.project.delete).toHaveBeenCalledWith({
        where: { id: 'proj_1' },
      });
    });

    it('throws NotFoundException when missing', async () => {
      prismaMock.project.findFirst.mockResolvedValue(null);

      await expect(service.remove('ws_1', 'missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prismaMock.project.delete).not.toHaveBeenCalled();
    });
  });
});
