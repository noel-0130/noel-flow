import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { WorkspaceRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WorkspacesService } from './workspaces.service';

const prismaMock = {
  workspace: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  workspaceMember: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
  },
};

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const workspaceRecord = {
  id: 'ws_1',
  name: 'My Team',
  slug: 'my-team',
  ownerId: 'user_1',
  createdAt,
  updatedAt: createdAt,
};
const ownerMember = {
  id: 'member_owner',
  workspaceId: 'ws_1',
  userId: 'user_1',
  role: WorkspaceRole.OWNER,
  createdAt,
  updatedAt: createdAt,
};
const adminMember = {
  id: 'member_admin',
  workspaceId: 'ws_1',
  userId: 'user_2',
  role: WorkspaceRole.ADMIN,
  createdAt,
  updatedAt: createdAt,
};
const plainMember = {
  id: 'member_plain',
  workspaceId: 'ws_1',
  userId: 'user_3',
  role: WorkspaceRole.MEMBER,
  createdAt,
  updatedAt: createdAt,
};

describe('WorkspacesService', () => {
  let service: WorkspacesService;

  beforeEach(() => {
    service = new WorkspacesService(prismaMock as unknown as PrismaService);
  });

  describe('create', () => {
    it('slugifies the name and adds the creator as owner', async () => {
      prismaMock.workspace.findUnique.mockResolvedValue(null);
      prismaMock.workspace.create.mockResolvedValue(workspaceRecord);

      await service.create('user_1', { name: '  My Team ' });

      expect(prismaMock.workspace.create).toHaveBeenCalledWith({
        data: {
          name: 'My Team',
          slug: 'my-team',
          ownerId: 'user_1',
          members: {
            create: { userId: 'user_1', role: WorkspaceRole.OWNER },
          },
        },
      });
    });

    it('appends a suffix when the slug is taken', async () => {
      prismaMock.workspace.findUnique
        .mockResolvedValueOnce({ id: 'other' })
        .mockResolvedValueOnce(null);
      prismaMock.workspace.create.mockResolvedValue(workspaceRecord);

      await service.create('user_1', { name: 'My Team' });

      expect(prismaMock.workspace.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ slug: 'my-team-2' }),
        }),
      );
    });
  });

  describe('listForUser', () => {
    it('returns workspaces with role and counts', async () => {
      prismaMock.workspace.findMany.mockResolvedValue([
        {
          ...workspaceRecord,
          members: [{ role: WorkspaceRole.MEMBER }],
          _count: { members: 3, projects: 2 },
        },
      ]);

      const result = await service.listForUser('user_1');

      expect(prismaMock.workspace.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { members: { some: { userId: 'user_1' } } } }),
      );
      expect(result).toEqual([
        {
          ...workspaceRecord,
          role: WorkspaceRole.MEMBER,
          memberCount: 3,
          projectCount: 2,
        },
      ]);
    });
  });

  describe('getById', () => {
    it('throws NotFoundException when the workspace is missing', async () => {
      prismaMock.workspace.findUnique.mockResolvedValue(null);

      await expect(service.getById('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('updates the name when the workspace exists', async () => {
      prismaMock.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
      prismaMock.workspace.update.mockResolvedValue({
        ...workspaceRecord,
        name: 'Renamed',
      });

      await service.update('ws_1', { name: 'Renamed' });

      expect(prismaMock.workspace.update).toHaveBeenCalledWith({
        where: { id: 'ws_1' },
        data: { name: 'Renamed' },
      });
    });

    it('rejects a slug already used by another workspace', async () => {
      prismaMock.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
      prismaMock.workspace.findFirst.mockResolvedValue({ id: 'other' });

      await expect(
        service.update('ws_1', { slug: 'taken' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prismaMock.workspace.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes an existing workspace', async () => {
      prismaMock.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
      prismaMock.workspace.delete.mockResolvedValue(workspaceRecord);

      await service.remove('ws_1');

      expect(prismaMock.workspace.delete).toHaveBeenCalledWith({
        where: { id: 'ws_1' },
      });
    });

    it('throws NotFoundException when missing', async () => {
      prismaMock.workspace.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prismaMock.workspace.delete).not.toHaveBeenCalled();
    });
  });

  describe('listMembers', () => {
    it('returns members for an existing workspace', async () => {
      prismaMock.workspace.findUnique.mockResolvedValue({ id: 'ws_1' });
      prismaMock.workspaceMember.findMany.mockResolvedValue([]);

      await service.listMembers('ws_1');

      expect(prismaMock.workspaceMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { workspaceId: 'ws_1' } }),
      );
    });
  });

  describe('addMember', () => {
    it('adds an existing user as a member', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ id: 'user_3' });
      prismaMock.workspaceMember.findUnique.mockResolvedValue(null);
      prismaMock.workspaceMember.create.mockResolvedValue(plainMember);

      await service.addMember('ws_1', ownerMember, {
        email: '  New@Example.com ',
        role: WorkspaceRole.MEMBER,
      });

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'new@example.com' },
        select: { id: true },
      });
      expect(prismaMock.workspaceMember.create).toHaveBeenCalledWith({
        data: {
          workspaceId: 'ws_1',
          userId: 'user_3',
          role: WorkspaceRole.MEMBER,
        },
        select: expect.any(Object),
      });
    });

    it('forbids an admin from assigning the admin role', async () => {
      await expect(
        service.addMember('ws_1', adminMember, {
          email: 'new@example.com',
          role: WorkspaceRole.ADMIN,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the user does not exist', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(
        service.addMember('ws_1', ownerMember, {
          email: 'missing@example.com',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects an existing member', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ id: 'user_3' });
      prismaMock.workspaceMember.findUnique.mockResolvedValue({
        id: 'member_plain',
      });

      await expect(
        service.addMember('ws_1', ownerMember, { email: 'new@example.com' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prismaMock.workspaceMember.create).not.toHaveBeenCalled();
    });
  });

  describe('updateMemberRole', () => {
    it('lets the owner promote a member to admin', async () => {
      prismaMock.workspaceMember.findFirst.mockResolvedValue(plainMember);
      prismaMock.workspaceMember.update.mockResolvedValue({
        ...plainMember,
        role: WorkspaceRole.ADMIN,
      });

      await service.updateMemberRole('ws_1', ownerMember, 'member_plain', {
        role: WorkspaceRole.ADMIN,
      });

      expect(prismaMock.workspaceMember.update).toHaveBeenCalledWith({
        where: { id: 'member_plain' },
        data: { role: WorkspaceRole.ADMIN },
        select: expect.any(Object),
      });
    });

    it('forbids changing the owner role', async () => {
      prismaMock.workspaceMember.findFirst.mockResolvedValue(ownerMember);

      await expect(
        service.updateMemberRole('ws_1', ownerMember, 'member_owner', {
          role: WorkspaceRole.ADMIN,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prismaMock.workspaceMember.update).not.toHaveBeenCalled();
    });

    it('forbids an admin from promoting a member to admin', async () => {
      prismaMock.workspaceMember.findFirst.mockResolvedValue(plainMember);

      await expect(
        service.updateMemberRole('ws_1', adminMember, 'member_plain', {
          role: WorkspaceRole.ADMIN,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('removeMember', () => {
    it('lets the owner remove a member', async () => {
      prismaMock.workspaceMember.findFirst.mockResolvedValue(plainMember);
      prismaMock.workspaceMember.delete.mockResolvedValue(plainMember);

      await service.removeMember('ws_1', ownerMember, 'member_plain');

      expect(prismaMock.workspaceMember.delete).toHaveBeenCalledWith({
        where: { id: 'member_plain' },
      });
    });

    it('forbids removing the owner', async () => {
      prismaMock.workspaceMember.findFirst.mockResolvedValue(ownerMember);

      await expect(
        service.removeMember('ws_1', ownerMember, 'member_owner'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prismaMock.workspaceMember.delete).not.toHaveBeenCalled();
    });

    it('forbids an admin from removing an admin', async () => {
      prismaMock.workspaceMember.findFirst.mockResolvedValue(adminMember);

      await expect(
        service.removeMember('ws_1', adminMember, 'member_admin'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
