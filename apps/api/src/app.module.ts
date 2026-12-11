import { Module } from "@nestjs/common";
import { ActivityModule } from "./activity/activity.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { AuthModule } from "./auth/auth.module";
import { CommentsModule } from "./comments/comments.module";
import { HealthController } from "./health.controller";
import { IssuesModule } from "./issues/issues.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ProjectsModule } from "./projects/projects.module";
import { WorkspacesModule } from "./workspaces/workspaces.module";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    WorkspacesModule,
    ProjectsModule,
    IssuesModule,
    CommentsModule,
    ActivityModule,
    NotificationsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
