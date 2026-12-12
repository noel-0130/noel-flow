import {
  ExecutionContext,
  INestApplication,
  Provider,
  Type,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthUser } from '../auth/types/auth-user.type';

export const testUser: AuthUser = {
  id: 'user_1',
  email: 'tester@example.com',
  role: 'USER',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

interface RequestWithUser {
  headers: Record<string, string | undefined>;
  user?: AuthUser;
}

interface CreateTestAppOptions {
  controllers: Type<unknown>[];
  providers?: Provider[];
  user?: AuthUser;
}

export async function createTestApp({
  controllers,
  providers = [],
  user = testUser,
}: CreateTestAppOptions): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ controllers, providers })
    .overrideGuard(JwtAuthGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const request = context
          .switchToHttp()
          .getRequest<RequestWithUser>();

        if (!request.headers.authorization?.startsWith('Bearer ')) {
          throw new UnauthorizedException();
        }

        request.user = user;
        return true;
      },
    })
    .compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return app;
}
