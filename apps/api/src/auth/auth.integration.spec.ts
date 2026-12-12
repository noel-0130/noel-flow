import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { PrismaService } from "../prisma/prisma.service";
import {
  DEFAULT_PASSWORD,
  registerUser,
  auth,
} from "../testing/integration/actions";
import {
  createIntegrationApp,
  IntegrationApp,
} from "../testing/integration/create-integration-app";
import { resetDatabase } from "../testing/integration/reset-database";

describe("Auth (integration)", () => {
  let context: IntegrationApp;
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    context = await createIntegrationApp();
    app = context.app;
    prisma = context.prisma;
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  it("registers a user and stores a bcrypt password hash", async () => {
    const response = await request(app.getHttpServer())
      .post("/auth/register")
      .send({ email: "jane@example.com", password: DEFAULT_PASSWORD })
      .expect(201);

    expect(response.body.user).toMatchObject({
      email: "jane@example.com",
      role: "USER",
    });
    expect(typeof response.body.accessToken).toBe("string");
    expect(typeof response.body.refreshToken).toBe("string");

    const user = await prisma.user.findUnique({
      where: { email: "jane@example.com" },
    });

    expect(user).not.toBeNull();
    expect(user?.passwordHash).not.toBe(DEFAULT_PASSWORD);
    expect(user?.passwordHash.startsWith("$2")).toBe(true);
  });

  it("rejects a duplicate email after normalizing case", async () => {
    await registerUser(app, "jane@example.com");

    await request(app.getHttpServer())
      .post("/auth/register")
      .send({ email: "JANE@example.com", password: DEFAULT_PASSWORD })
      .expect(409);

    await expect(prisma.user.count()).resolves.toBe(1);
  });

  it("logs in with valid credentials and rejects a wrong password", async () => {
    await registerUser(app, "jane@example.com");

    const login = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "jane@example.com", password: DEFAULT_PASSWORD })
      .expect(200);

    expect(typeof login.body.accessToken).toBe("string");
    expect(login.body.user.email).toBe("jane@example.com");

    await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "jane@example.com", password: "WrongPassword1!" })
      .expect(401);
  });

  it("rotates refresh tokens and rejects the revoked one", async () => {
    const session = await registerUser(app, "jane@example.com");

    const refreshed = await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken: session.refreshToken })
      .expect(200);

    expect(refreshed.body.refreshToken).not.toBe(session.refreshToken);

    await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken: session.refreshToken })
      .expect(401);

    await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken: refreshed.body.refreshToken })
      .expect(200);
  });

  it("revokes the refresh token on logout", async () => {
    const session = await registerUser(app, "jane@example.com");

    const logout = await request(app.getHttpServer())
      .post("/auth/logout")
      .send({ refreshToken: session.refreshToken })
      .expect(200);

    expect(logout.body).toEqual({ success: true });

    await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken: session.refreshToken })
      .expect(401);
  });

  it("returns the current user for a valid access token only", async () => {
    const session = await registerUser(app, "jane@example.com");

    const me = await request(app.getHttpServer())
      .get("/auth/me")
      .set(auth(session.accessToken))
      .expect(200);

    expect(me.body).toMatchObject({
      id: session.user.id,
      email: "jane@example.com",
      role: "USER",
    });

    await request(app.getHttpServer()).get("/auth/me").expect(401);

    await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", "Bearer not-a-real-token")
      .expect(401);
  });
});
