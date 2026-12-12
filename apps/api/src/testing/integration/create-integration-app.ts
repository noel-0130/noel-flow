import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { AppModule } from "../../app.module";
import { PrismaService } from "../../prisma/prisma.service";
import { RealtimeGateway } from "../../realtime/realtime.gateway";

export interface IntegrationRealtimeMock {
  emitIssueCreated: jest.Mock;
  emitIssueUpdated: jest.Mock;
  emitIssueDeleted: jest.Mock;
  emitCommentCreated: jest.Mock;
  emitCommentUpdated: jest.Mock;
  emitCommentDeleted: jest.Mock;
  emitActivityCreated: jest.Mock;
  emitNotificationCreated: jest.Mock;
}

export interface IntegrationApp {
  app: INestApplication;
  prisma: PrismaService;
  realtime: IntegrationRealtimeMock;
}

function createRealtimeMock(): IntegrationRealtimeMock {
  return {
    emitIssueCreated: jest.fn(),
    emitIssueUpdated: jest.fn(),
    emitIssueDeleted: jest.fn(),
    emitCommentCreated: jest.fn(),
    emitCommentUpdated: jest.fn(),
    emitCommentDeleted: jest.fn(),
    emitActivityCreated: jest.fn(),
    emitNotificationCreated: jest.fn(),
  };
}

export async function createIntegrationApp(): Promise<IntegrationApp> {
  const realtime = createRealtimeMock();

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(RealtimeGateway)
    .useValue(realtime)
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

  return {
    app,
    prisma: app.get(PrismaService),
    realtime,
  };
}
