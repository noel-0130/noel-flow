import { JwtService } from "@nestjs/jwt";
import { WsException } from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "./realtime.gateway";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

const jwtMock = {
  verifyAsync: jest.fn(),
};

const prismaMock = {
  project: { findFirst: jest.fn() },
  workspaceMember: { findUnique: jest.fn() },
};

function createClient(
  auth: Record<string, unknown> = {},
  headers: Record<string, unknown> = {},
) {
  return {
    data: {} as { userId?: string },
    handshake: { auth, headers },
    disconnect: jest.fn(),
    join: jest.fn().mockResolvedValue(undefined),
  };
}

describe("RealtimeGateway", () => {
  let gateway: RealtimeGateway;

  beforeEach(() => {
    jest.resetAllMocks();
    gateway = new RealtimeGateway(
      jwtMock as unknown as JwtService,
      prismaMock as unknown as PrismaService,
    );
  });

  describe("handleConnection", () => {
    it("disconnects clients without a token", async () => {
      const client = createClient();

      await gateway.handleConnection(client as unknown as Socket);

      expect(jwtMock.verifyAsync).not.toHaveBeenCalled();
      expect(client.disconnect).toHaveBeenCalledWith(true);
    });

    it("disconnects clients with an invalid token", async () => {
      jwtMock.verifyAsync.mockRejectedValue(new Error("invalid"));
      const client = createClient({ token: "bad" });

      await gateway.handleConnection(client as unknown as Socket);

      expect(client.data.userId).toBeUndefined();
      expect(client.disconnect).toHaveBeenCalledWith(true);
    });

    it("authenticates a valid handshake token and joins a user room", async () => {
      jwtMock.verifyAsync.mockResolvedValue({ sub: "user_1" });
      const client = createClient({ token: "good" });

      await gateway.handleConnection(client as unknown as Socket);

      expect(jwtMock.verifyAsync).toHaveBeenCalledWith("good");
      expect(client.data.userId).toBe("user_1");
      expect(client.join).toHaveBeenCalledWith("user:user_1");
      expect(client.disconnect).not.toHaveBeenCalled();
    });

    it("authenticates a bearer header token", async () => {
      jwtMock.verifyAsync.mockResolvedValue({ sub: "user_2" });
      const client = createClient({}, { authorization: "Bearer header_token" });

      await gateway.handleConnection(client as unknown as Socket);

      expect(jwtMock.verifyAsync).toHaveBeenCalledWith("header_token");
      expect(client.data.userId).toBe("user_2");
      expect(client.join).toHaveBeenCalledWith("user:user_2");
    });
  });

  describe("handleJoinProject", () => {
    it("rejects unauthenticated sockets", async () => {
      const client = createClient();

      await expect(
        gateway.handleJoinProject(client as unknown as Socket, {
          workspaceId: "ws_1",
          projectId: "proj_1",
        }),
      ).rejects.toBeInstanceOf(WsException);
    });

    it("requires workspace and project identifiers", async () => {
      const client = createClient();
      client.data.userId = "user_1";

      await expect(
        gateway.handleJoinProject(client as unknown as Socket, {}),
      ).rejects.toBeInstanceOf(WsException);
      expect(client.join).not.toHaveBeenCalled();
    });

    it("rejects a project outside the workspace", async () => {
      const client = createClient();
      client.data.userId = "user_1";
      prismaMock.project.findFirst.mockResolvedValue(null);

      await expect(
        gateway.handleJoinProject(client as unknown as Socket, {
          workspaceId: "ws_1",
          projectId: "proj_1",
        }),
      ).rejects.toBeInstanceOf(WsException);
      expect(client.join).not.toHaveBeenCalled();
    });

    it("rejects non-members of the workspace", async () => {
      const client = createClient();
      client.data.userId = "user_1";
      prismaMock.project.findFirst.mockResolvedValue({ id: "proj_1" });
      prismaMock.workspaceMember.findUnique.mockResolvedValue(null);

      await expect(
        gateway.handleJoinProject(client as unknown as Socket, {
          workspaceId: "ws_1",
          projectId: "proj_1",
        }),
      ).rejects.toBeInstanceOf(WsException);
      expect(client.join).not.toHaveBeenCalled();
    });

    it("joins the project room for members", async () => {
      const client = createClient();
      client.data.userId = "user_1";
      prismaMock.project.findFirst.mockResolvedValue({ id: "proj_1" });
      prismaMock.workspaceMember.findUnique.mockResolvedValue({
        id: "member_1",
      });

      const result = await gateway.handleJoinProject(
        client as unknown as Socket,
        { workspaceId: "ws_1", projectId: "proj_1" },
      );

      expect(prismaMock.project.findFirst).toHaveBeenCalledWith({
        where: { id: "proj_1", workspaceId: "ws_1" },
        select: { id: true },
      });
      expect(prismaMock.workspaceMember.findUnique).toHaveBeenCalledWith({
        where: {
          workspaceId_userId: { workspaceId: "ws_1", userId: "user_1" },
        },
        select: { id: true },
      });
      expect(client.join).toHaveBeenCalledWith("project:proj_1");
      expect(result).toEqual({ room: "project:proj_1" });
    });
  });

  describe("emit helpers", () => {
    it("emits scoped issue events to the project room", () => {
      const emit = jest.fn();
      const to = jest.fn().mockReturnValue({ emit });
      gateway.server = { to } as unknown as Server;

      gateway.emitIssueCreated("proj_1", { id: "issue_1" });
      gateway.emitIssueUpdated("proj_1", { id: "issue_2" });
      gateway.emitIssueDeleted("proj_1", "issue_3");

      expect(to).toHaveBeenCalledWith("project:proj_1");
      expect(emit).toHaveBeenCalledWith("issue:created", {
        projectId: "proj_1",
        issue: { id: "issue_1" },
      });
      expect(emit).toHaveBeenCalledWith("issue:updated", {
        projectId: "proj_1",
        issue: { id: "issue_2" },
      });
      expect(emit).toHaveBeenCalledWith("issue:deleted", {
        projectId: "proj_1",
        issueId: "issue_3",
      });
    });

    it("emits scoped comment events to the project room", () => {
      const emit = jest.fn();
      const to = jest.fn().mockReturnValue({ emit });
      gateway.server = { to } as unknown as Server;

      gateway.emitCommentCreated("proj_1", "issue_1", { id: "comment_1" });
      gateway.emitCommentUpdated("proj_1", "issue_1", { id: "comment_2" });
      gateway.emitCommentDeleted("proj_1", "issue_1", "comment_3");

      expect(to).toHaveBeenCalledWith("project:proj_1");
      expect(emit).toHaveBeenCalledWith("comment:created", {
        projectId: "proj_1",
        issueId: "issue_1",
        comment: { id: "comment_1" },
      });
      expect(emit).toHaveBeenCalledWith("comment:updated", {
        projectId: "proj_1",
        issueId: "issue_1",
        comment: { id: "comment_2" },
      });
      expect(emit).toHaveBeenCalledWith("comment:deleted", {
        projectId: "proj_1",
        issueId: "issue_1",
        commentId: "comment_3",
      });
    });
    it("emits scoped activity events to the project room", () => {
      const emit = jest.fn();
      const to = jest.fn().mockReturnValue({ emit });
      gateway.server = { to } as unknown as Server;

      gateway.emitActivityCreated("proj_1", { id: "activity_1" });

      expect(to).toHaveBeenCalledWith("project:proj_1");
      expect(emit).toHaveBeenCalledWith("activity:created", {
        projectId: "proj_1",
        activity: { id: "activity_1" },
      });
    });

    it("emits notifications to the user room", () => {
      const emit = jest.fn();
      const to = jest.fn().mockReturnValue({ emit });
      gateway.server = { to } as unknown as Server;

      gateway.emitNotificationCreated("user_1", { id: "notif_1" });

      expect(to).toHaveBeenCalledWith("user:user_1");
      expect(emit).toHaveBeenCalledWith("notification:created", {
        notification: { id: "notif_1" },
      });
    });
  });
});
