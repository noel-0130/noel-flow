import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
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
};

const jwtMock = {
  sign: jest.fn(),
};

const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const userRecord = {
  id: 'user_1',
  email: 'jane@example.com',
  passwordHash: 'hashed-password',
  createdAt,
  updatedAt: createdAt,
};
const selectedUser = {
  id: userRecord.id,
  email: userRecord.email,
  createdAt: userRecord.createdAt,
};

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    service = new AuthService(
      prismaMock as unknown as PrismaService,
      jwtMock as unknown as JwtService,
    );
    jwtMock.sign.mockReturnValue('signed-token');
  });

  describe('register', () => {
    it('hashes the password, creates the user, and returns a token', async () => {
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
        select: { id: true, email: true, createdAt: true },
      });
      expect(jwtMock.sign).toHaveBeenCalledWith({
        sub: 'user_1',
        email: 'jane@example.com',
      });
      expect(result).toEqual({
        accessToken: 'signed-token',
        user: selectedUser,
      });
    });

    it('throws ConflictException when the email already exists', async () => {
      prismaMock.user.findUnique.mockResolvedValue(userRecord);

      await expect(
        service.register({ email: 'jane@example.com', password: 'password123' }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(bcryptMock.hash).not.toHaveBeenCalled();
      expect(prismaMock.user.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('returns a token when credentials are valid', async () => {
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

  describe('findById', () => {
    it('returns the user when found', async () => {
      prismaMock.user.findUnique.mockResolvedValue(selectedUser);

      await expect(service.findById('user_1')).resolves.toEqual(selectedUser);
      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        select: { id: true, email: true, createdAt: true },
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
