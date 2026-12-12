import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { testUser, createTestApp } from '../testing/create-test-app';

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

const authService = {
  register: jest.fn(),
  login: jest.fn(),
  refresh: jest.fn(),
  logout: jest.fn(),
  findById: jest.fn(),
};

describe('AuthController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();
    app = await createTestApp({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /auth/register returns 201 and delegates to the service', async () => {
    authService.register.mockResolvedValue({
      accessToken: 'access',
      refreshToken: 'refresh',
    });

    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'jane@example.com', password: 'Password123!' })
      .expect(201);

    expect(response.body).toEqual({
      accessToken: 'access',
      refreshToken: 'refresh',
    });
    expect(authService.register).toHaveBeenCalledTimes(1);
    expect(authService.register).toHaveBeenCalledWith({
      email: 'jane@example.com',
      password: 'Password123!',
    });
  });

  it('POST /auth/login returns 200 instead of the default 201', async () => {
    authService.login.mockResolvedValue({
      accessToken: 'access',
      refreshToken: 'refresh',
    });

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'jane@example.com', password: 'Password123!' })
      .expect(200);

    expect(authService.login).toHaveBeenCalledWith({
      email: 'jane@example.com',
      password: 'Password123!',
    });
  });

  it('POST /auth/refresh forwards the refresh token', async () => {
    authService.refresh.mockResolvedValue({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
    });

    await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: 'stored-token' })
      .expect(200);

    expect(authService.refresh).toHaveBeenCalledWith('stored-token');
  });

  it('POST /auth/logout revokes the token and returns success', async () => {
    authService.logout.mockResolvedValue(undefined);

    const response = await request(app.getHttpServer())
      .post('/auth/logout')
      .send({ refreshToken: 'stored-token' })
      .expect(200);

    expect(response.body).toEqual({ success: true });
    expect(authService.logout).toHaveBeenCalledWith('stored-token');
  });

  it('GET /auth/me returns the authenticated user', async () => {
    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', 'Bearer token')
      .expect(200);

    expect(response.body).toEqual({
      ...testUser,
      createdAt: testUser.createdAt.toISOString(),
    });
  });

  it('rejects invalid and unknown registration fields', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'not-an-email', password: 'short' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'jane@example.com',
        password: 'Password123!',
        isAdmin: true,
      })
      .expect(400);

    expect(authService.register).not.toHaveBeenCalled();
  });

  it('rejects an empty refresh token', async () => {
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: '' })
      .expect(400);

    expect(authService.refresh).not.toHaveBeenCalled();
  });

  it('requires authentication for GET /auth/me', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });
});
