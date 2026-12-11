import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto';

export type NotificationInput = {
  userId: string;
  actorId: string;
  workspaceId: string;
  projectId: string;
  issueId: string;
  type: NotificationType;
  metadata?: Prisma.InputJsonValue;
};

const NOTIFICATION_INCLUDE = {
  actor: { select: { id: true, email: true } },
  issue: { select: { id: true, number: true, title: true } },
} as const;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordMany(client: Prisma.TransactionClient, inputs: NotificationInput[]) {
    const seen = new Set<string>();
    const created = [] as Array<
      Prisma.NotificationGetPayload<{ include: typeof NOTIFICATION_INCLUDE }>
    >;

    for (const input of inputs) {
      if (input.userId === input.actorId) continue;
      const key = `${input.userId}:${input.type}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const notification = await client.notification.create({
        data: {
          userId: input.userId,
          actorId: input.actorId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          issueId: input.issueId,
          type: input.type,
          metadata: input.metadata ?? {},
        },
        include: NOTIFICATION_INCLUDE,
      });
      created.push(notification);
    }

    return created;
  }

  async list(userId: string, query: ListNotificationsQueryDto) {
    const take = query.take ?? 20;
    const skip = query.skip ?? 0;
    const where: Prisma.NotificationWhereInput = { userId };
    if (query.unreadOnly) where.readAt = null;

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        skip,
        include: NOTIFICATION_INCLUDE,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);

    return { items, total, unreadCount, take, skip };
  }

  async markRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true, readAt: true },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.readAt) {
      return this.prisma.notification.findUniqueOrThrow({
        where: { id: notification.id },
        include: NOTIFICATION_INCLUDE,
      });
    }

    return this.prisma.notification.update({
      where: { id: notification.id },
      data: { readAt: new Date() },
      include: NOTIFICATION_INCLUDE,
    });
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });

    return { updated: result.count };
  }
}
