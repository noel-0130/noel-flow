import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { WorkspaceMemberGuard } from "../workspaces/guards/workspace-member.guard";
import { ActivityService } from "./activity.service";
import { ListActivityQueryDto } from "./dto/list-activity-query.dto";

@Controller("workspaces/:workspaceId/projects/:projectId")
@UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Get("activity")
  list(
    @Param("workspaceId") workspaceId: string,
    @Param("projectId") projectId: string,
    @Query() query: ListActivityQueryDto,
  ) {
    return this.activityService.list(workspaceId, projectId, query);
  }

  @Get("issues/:issueId/activity")
  listForIssue(
    @Param("workspaceId") workspaceId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
    @Query() query: ListActivityQueryDto,
  ) {
    return this.activityService.list(workspaceId, projectId, query, issueId);
  }
}
