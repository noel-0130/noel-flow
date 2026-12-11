import { NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

const prismaMock = {
  notification: {
    create: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    findFirst: jest.fn(),
    findUniqueOrThrow: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
};

const baseNotification = {
  id: 'notif_1',
  userId: 'user_2',
  actorId: 'user_1',
  workspaceId: 'ws_1',
  projectId: 'proj_1',
  issueId: 'issue_1',
  type: NotificationType.ISSUE_ASSIGNED,
  metadata: {},
  readAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  actor: { id: 'user_1', email: 'actor@example.com' },
  issue: { id: 'issue_1', number: 1, title: 'Fix bug' },
};

describe('NotificationsService', () => {
  let service: NotificationsService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new NotificationsService(prismaMock as unknown as PrismaService);
  });

  it('skips self-notifications and de-dupes recipients per type', async () => {
    prismaMock.notification.create.mockResolvedValue(baseNotification);

    const result = await service.recordMany(
      prismaMock as unknown as Prisma.TransactionClient,
      [
        {
          userId: 'user_1',
          actorId: 'user_1',
          workspaceId: 'ws_1',
          projectId: 'proj_1',
          issueId: 'issue_1',
          type: NotificationType.ISSUE_ASSIGNED,
        },
        {
          userId: 'user_2',
          actorId: 'user_1',
          workspaceId: 'ws_1',
          projectId: 'proj_1',
          issueId: 'issue_1',
          type: NotificationType.COMMENT_CREATED,
        },
        {
          userId: 'user_2',
          actorId: 'user_1',
          workspaceId: 'ws_1',
          projectId: 'proj_1',
          issueId: 'issue_1',
          type: NotificationType.COMMENT_CREATED,
        },
      ],
    );

    expect(prismaMock.notification.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user_2',
          type: NotificationType.COMMENT_CREATED,
        }),
      }),
    );
    expect(result).toEqual([baseNotification]);
  });

  it('lists notifications with unread count', async () => {
    prismaMock.notification.findMany.mockResolvedValue([baseNotification]);
    prismaMock.notification.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);

    const result = await service.list('user_2', { unreadOnly: true, take: 10, skip: 0 });

    expect(prismaMock.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user_2', readAt: null },
        take: 10,
        skip: 0,
      }),
    );
    expect(result).toEqual({ items: [baseNotification], total: 1, unreadCount: 1, take: 10, skip: 0 });
  });

  it('throws when marking a missing notification as read', async () => {
    prismaMock.notification.findFirst.mockResolvedValue(null);

    await expect(service.markRead('user_2', 'missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('marks all as read', async () => {
    prismaMock.notification.updateMany.mockResolvedValue({ count: 3 });

    await expect(service.markAllRead('user_2')).resolves.toEqual({ updated: 3 });
  });
});
