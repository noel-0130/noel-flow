import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {},
}));

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

const prismaMock = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
  refreshToken: {
    findUnique: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
  },
};

const jwtMock = {
  sign: jest.fn(),
};

const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const selectedUser = {
  id: 'user_1',
  email: 'jane@example.com',
  role: Role.USER,
  createdAt,
};
const userRecord = {
  ...selectedUser,
  passwordHash: 'hashed-password',
  updatedAt: createdAt,
};

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    service = new AuthService(
      prismaMock as unknown as PrismaService,
      jwtMock as unknown as JwtService,
    );
    jwtMock.sign.mockReturnValue('signed-token');
    prismaMock.refreshToken.create.mockResolvedValue({});
  });

  describe('register', () => {
    it('hashes the password, creates the user, and issues tokens', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      bcryptMock.hash.mockResolvedValue('hashed-password' as never);
      prismaMock.user.create.mockResolvedValue(selectedUser);

      const result = await service.register({
        email: '  Jane@Example.com ',
        password: 'password123',
      });

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'jane@example.com' },
      });
      expect(bcryptMock.hash).toHaveBeenCalledWith('password123', 12);
      expect(prismaMock.user.create).toHaveBeenCalledWith({
        data: { email: 'jane@example.com', passwordHash: 'hashed-password' },
        select: { id: true, email: true, role: true, createdAt: true },
      });
      expect(jwtMock.sign).toHaveBeenCalledWith({
        sub: 'user_1',
        email: 'jane@example.com',
        role: Role.USER,
      });
      expect(result.accessToken).toBe('signed-token');
      expect(result.refreshToken).toMatch(/^[a-f0-9]{64}$/);
      expect(result.user).toEqual(selectedUser);

      const storedToken = prismaMock.refreshToken.create.mock.calls[0][0];
      expect(storedToken.data).toMatchObject({
        tokenHash: sha256(result.refreshToken),
        userId: 'user_1',
      });
      expect(storedToken.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('throws ConflictException when the email already exists', async () => {
      prismaMock.user.findUnique.mockResolvedValue(userRecord);

      await expect(
        service.register({ email: 'jane@example.com', password: 'password123' }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(bcryptMock.hash).not.toHaveBeenCalled();
      expect(prismaMock.user.create).not.toHaveBeenCalled();
      expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('issues tokens when credentials are valid', async () => {
      prismaMock.user.findUnique.mockResolvedValue(userRecord);
      bcryptMock.compare.mockResolvedValue(true as never);

      const result = await service.login({
        email: 'Jane@Example.com',
        password: 'password123',
      });

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'jane@example.com' },
      });
      expect(bcryptMock.compare).toHaveBeenCalledWith(
        'password123',
        'hashed-password',
      );
      expect(result.accessToken).toBe('signed-token');
      expect(result.refreshToken).toMatch(/^[a-f0-9]{64}$/);
      expect(result.user).toEqual(selectedUser);
    });

    it('throws UnauthorizedException when the user does not exist', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'password123' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(bcryptMock.compare).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException when the password is wrong', async () => {
      prismaMock.user.findUnique.mockResolvedValue(userRecord);
      bcryptMock.compare.mockResolvedValue(false as never);

      await expect(
        service.login({ email: 'jane@example.com', password: 'wrongpass' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    const refreshToken = 'refresh-token-value';

    it('rotates the token and issues a new pair', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue({
        id: 'rt_1',
        tokenHash: sha256(refreshToken),
        userId: 'user_1',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        createdAt,
        user: selectedUser,
      });
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.refresh(refreshToken);

      expect(prismaMock.refreshToken.findUnique).toHaveBeenCalledWith({
        where: { tokenHash: sha256(refreshToken) },
        include: {
          user: {
            select: { id: true, email: true, role: true, createdAt: true },
          },
        },
      });
      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'rt_1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(result.accessToken).toBe('signed-token');
      expect(result.refreshToken).not.toBe(refreshToken);
      expect(result.user).toEqual(selectedUser);
    });

    it('rejects an unknown token', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refresh(refreshToken)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prismaMock.refreshToken.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a revoked token', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue({
        id: 'rt_1',
        tokenHash: sha256(refreshToken),
        userId: 'user_1',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: new Date(),
        createdAt,
        user: selectedUser,
      });

      await expect(service.refresh(refreshToken)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prismaMock.refreshToken.updateMany).not.toHaveBeenCalled();
    });

    it('revokes and rejects an expired token', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue({
        id: 'rt_1',
        tokenHash: sha256(refreshToken),
        userId: 'user_1',
        expiresAt: new Date(Date.now() - 60_000),
        revokedAt: null,
        createdAt,
        user: selectedUser,
      });
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      await expect(service.refresh(refreshToken)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'rt_1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('rejects when the token was already rotated concurrently', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue({
        id: 'rt_1',
        tokenHash: sha256(refreshToken),
        userId: 'user_1',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        createdAt,
        user: selectedUser,
      });
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.refresh(refreshToken)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('revokes the matching active refresh token', async () => {
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      await service.logout('refresh-token-value');

      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          tokenHash: sha256('refresh-token-value'),
          revokedAt: null,
        },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('findById', () => {
    it('returns the user including role when found', async () => {
      prismaMock.user.findUnique.mockResolvedValue(selectedUser);

      await expect(service.findById('user_1')).resolves.toEqual(selectedUser);
      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        select: { id: true, email: true, role: true, createdAt: true },
      });
    });

    it('throws UnauthorizedException when the user is missing', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(service.findById('missing')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });
});
