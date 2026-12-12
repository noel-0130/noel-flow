import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { testUser, createTestApp } from '../testing/create-test-app';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

jest.mock('@nestjs/passport', () => ({
  AuthGuard: () =>
    class {
      canActivate() {
        return true;
      }
    },
}));

const notificationsService = {
  list: jest.fn(),
  markRead: jest.fn(),
  markAllRead: jest.fn(),
};

describe('NotificationsController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();
    app = await createTestApp({
      controllers: [NotificationsController],
      providers: [
        { provide: NotificationsService, useValue: notificationsService },
      ],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /notifications scopes the list to the authenticated user', async () => {
    notificationsService.list.mockResolvedValue({
      items: [],
      total: 0,
      unreadCount: 0,
    });

    const response = await request(app.getHttpServer())
      .get('/notifications?skip=2&take=5&unreadOnly=true')
      .set('Authorization', 'Bearer token')
      .expect(200);

    expect(response.body).toEqual({ items: [], total: 0, unreadCount: 0 });
    expect(notificationsService.list).toHaveBeenCalledWith(
      testUser.id,
      expect.objectContaining({ skip: 2, take: 5, unreadOnly: true }),
    );
  });

  it('rejects an out-of-range take value', async () => {
    await request(app.getHttpServer())
      .get('/notifications?take=101')
      .set('Authorization', 'Bearer token')
      .expect(400);

    expect(notificationsService.list).not.toHaveBeenCalled();
  });

  it('PATCH /notifications/:id/read scopes the update to the user', async () => {
    notificationsService.markRead.mockResolvedValue({ id: 'notification_1' });

    await request(app.getHttpServer())
      .patch('/notifications/notification_1/read')
      .set('Authorization', 'Bearer token')
      .expect(200);

    expect(notificationsService.markRead).toHaveBeenCalledWith(
      testUser.id,
      'notification_1',
    );
  });

  it('POST /notifications/read-all scopes the update to the user', async () => {
    notificationsService.markAllRead.mockResolvedValue({ count: 3 });

    const response = await request(app.getHttpServer())
      .post('/notifications/read-all')
      .set('Authorization', 'Bearer token')
      .expect(201);

    expect(response.body).toEqual({ count: 3 });
    expect(notificationsService.markAllRead).toHaveBeenCalledWith(testUser.id);
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get('/notifications').expect(401);
  });
});
