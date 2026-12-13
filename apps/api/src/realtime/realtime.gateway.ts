import { JwtService } from "@nestjs/jwt";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { parseCorsOrigins } from "../config/cors";
import { PrismaService } from "../prisma/prisma.service";

interface JwtPayload {
  sub: string;
  email?: string;
}

interface JoinProjectPayload {
  workspaceId?: unknown;
  projectId?: unknown;
}

export function projectRoom(projectId: string): string {
  return `project:${projectId}`;
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}

@WebSocketGateway({
  cors: {
    origin: parseCorsOrigins(),
  },
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const token = this.extractToken(client);

    if (!token) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      if (!payload?.sub) {
        throw new Error("Missing token subject");
      }
      client.data.userId = payload.sub;
      await client.join(userRoom(payload.sub));
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(_client: Socket): void {}

  @SubscribeMessage("project:join")
  async handleJoinProject(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: JoinProjectPayload,
  ): Promise<{ room: string }> {
    const userId = client.data.userId as string | undefined;
    if (!userId) {
      throw new WsException("Unauthorized");
    }

    const workspaceId =
      typeof body?.workspaceId === "string" ? body.workspaceId : null;
    const projectId =
      typeof body?.projectId === "string" ? body.projectId : null;

    if (!workspaceId || !projectId) {
      throw new WsException("workspaceId and projectId are required");
    }

    const project = await this.prisma.project.findFirst({
      where: { id: projectId, workspaceId },
      select: { id: true },
    });

    if (!project) {
      throw new WsException("Project not found");
    }

    const member = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      select: { id: true },
    });

    if (!member) {
      throw new WsException("You are not a member of this workspace");
    }

    const room = projectRoom(projectId);
    await client.join(room);
    return { room };
  }

  emitIssueCreated(projectId: string, issue: unknown): void {
    this.server
      .to(projectRoom(projectId))
      .emit("issue:created", { projectId, issue });
  }

  emitIssueUpdated(projectId: string, issue: unknown): void {
    this.server
      .to(projectRoom(projectId))
      .emit("issue:updated", { projectId, issue });
  }

  emitIssueDeleted(projectId: string, issueId: string): void {
    this.server
      .to(projectRoom(projectId))
      .emit("issue:deleted", { projectId, issueId });
  }

  emitCommentCreated(
    projectId: string,
    issueId: string,
    comment: unknown,
  ): void {
    this.server
      .to(projectRoom(projectId))
      .emit("comment:created", { projectId, issueId, comment });
  }

  emitCommentUpdated(
    projectId: string,
    issueId: string,
    comment: unknown,
  ): void {
    this.server
      .to(projectRoom(projectId))
      .emit("comment:updated", { projectId, issueId, comment });
  }

  emitCommentDeleted(
    projectId: string,
    issueId: string,
    commentId: string,
  ): void {
    this.server
      .to(projectRoom(projectId))
      .emit("comment:deleted", { projectId, issueId, commentId });
  }

  emitActivityCreated(projectId: string, activity: unknown): void {
    this.server
      .to(projectRoom(projectId))
      .emit("activity:created", { projectId, activity });
  }

  emitNotificationCreated(userId: string, notification: unknown): void {
    this.server
      .to(userRoom(userId))
      .emit("notification:created", { notification });
  }

  private extractToken(client: Socket): string | null {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === "string" && authToken) {
      return authToken;
    }

    const header = client.handshake.headers.authorization;
    if (typeof header === "string" && header.startsWith("Bearer ")) {
      return header.slice(7);
    }

    return null;
  }
}
