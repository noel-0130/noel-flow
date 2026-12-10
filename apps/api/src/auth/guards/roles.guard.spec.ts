import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AuthUser } from '../types/auth-user.type';
import { RolesGuard } from './roles.guard';

function createContext(user?: AuthUser): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function createGuard(requiredRoles?: Role[]): RolesGuard {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(requiredRoles),
  } as unknown as Reflector;

  return new RolesGuard(reflector);
}

const adminUser: AuthUser = {
  id: 'user_1',
  email: 'admin@example.com',
  role: Role.ADMIN,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

describe('RolesGuard', () => {
  it('allows access when no roles are required', () => {
    expect(createGuard(undefined).canActivate(createContext())).toBe(true);
  });

  it('allows a user with a required role', () => {
    expect(createGuard([Role.ADMIN]).canActivate(createContext(adminUser))).toBe(
      true,
    );
  });

  it('rejects a user without the required role', () => {
    expect(
      createGuard([Role.ADMIN]).canActivate(
        createContext({ ...adminUser, role: Role.USER }),
      ),
    ).toBe(false);
  });

  it('rejects when there is no authenticated user', () => {
    expect(createGuard([Role.ADMIN]).canActivate(createContext())).toBe(false);
  });
});
