import { Module } from "@nestjs/common";
import { ActivityModule } from "../activity/activity.module";
import { AuthModule } from "../auth/auth.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { WorkspacesModule } from "../workspaces/workspaces.module";
import { IssuesController } from "./issues.controller";
import { IssuesService } from "./issues.service";

@Module({
  imports: [AuthModule, WorkspacesModule, RealtimeModule, ActivityModule],
  controllers: [IssuesController],
  providers: [IssuesService],
})
export class IssuesModule {}
