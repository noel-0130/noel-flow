import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { WorkspaceRole } from "@prisma/client";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { AuthUser } from "../auth/types/auth-user.type";
import { WorkspaceRoles } from "../workspaces/decorators/workspace-roles.decorator";
import { WorkspaceMemberGuard } from "../workspaces/guards/workspace-member.guard";
import { CreateIssueDto } from "./dto/create-issue.dto";
import { ListIssuesQueryDto } from "./dto/list-issues-query.dto";
import { UpdateIssueDto } from "./dto/update-issue.dto";
import { IssuesService } from "./issues.service";

@Controller("workspaces/:workspaceId/projects/:projectId/issues")
@UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
export class IssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  @Post()
  create(
    @Param("workspaceId") workspaceId: string,
    @Param("projectId") projectId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateIssueDto,
  ) {
    return this.issuesService.create(workspaceId, projectId, user.id, dto);
  }

  @Get()
  list(
    @Param("workspaceId") workspaceId: string,
    @Param("projectId") projectId: string,
    @Query() query: ListIssuesQueryDto,
  ) {
    return this.issuesService.list(workspaceId, projectId, query);
  }

  @Get(":issueId")
  get(
    @Param("workspaceId") workspaceId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
  ) {
    return this.issuesService.getById(workspaceId, projectId, issueId);
  }

  @Patch(":issueId")
  update(
    @Param("workspaceId") workspaceId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateIssueDto,
  ) {
    return this.issuesService.update(
      workspaceId,
      projectId,
      issueId,
      user.id,
      dto,
    );
  }

  @WorkspaceRoles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Delete(":issueId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param("workspaceId") workspaceId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
  ): Promise<void> {
    await this.issuesService.remove(workspaceId, projectId, issueId);
  }
}
