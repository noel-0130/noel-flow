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
  UseGuards,
} from '@nestjs/common';
import { WorkspaceRole } from '@prisma/client';
import type { WorkspaceMember } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthUser } from '../auth/types/auth-user.type';
import { CurrentWorkspaceMember } from './decorators/current-workspace-member.decorator';
import { WorkspaceRoles } from './decorators/workspace-roles.decorator';
import { AddMemberDto } from './dto/add-member.dto';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { WorkspaceMemberGuard } from './guards/workspace-member.guard';
import { WorkspacesService } from './workspaces.service';

@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateWorkspaceDto) {
    return this.workspacesService.create(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.workspacesService.listForUser(user.id);
  }

  @UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
  @Get(':workspaceId')
  get(@Param('workspaceId') workspaceId: string) {
    return this.workspacesService.getById(workspaceId);
  }

  @UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
  @WorkspaceRoles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Patch(':workspaceId')
  update(
    @Param('workspaceId') workspaceId: string,
    @Body() dto: UpdateWorkspaceDto,
  ) {
    return this.workspacesService.update(workspaceId, dto);
  }

  @UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
  @WorkspaceRoles(WorkspaceRole.OWNER)
  @Delete(':workspaceId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('workspaceId') workspaceId: string): Promise<void> {
    await this.workspacesService.remove(workspaceId);
  }

  @UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
  @Get(':workspaceId/members')
  members(@Param('workspaceId') workspaceId: string) {
    return this.workspacesService.listMembers(workspaceId);
  }

  @UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
  @WorkspaceRoles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Post(':workspaceId/members')
  addMember(
    @Param('workspaceId') workspaceId: string,
    @CurrentWorkspaceMember() actor: WorkspaceMember,
    @Body() dto: AddMemberDto,
  ) {
    return this.workspacesService.addMember(workspaceId, actor, dto);
  }

  @UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
  @WorkspaceRoles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Patch(':workspaceId/members/:memberId')
  updateMemberRole(
    @Param('workspaceId') workspaceId: string,
    @CurrentWorkspaceMember() actor: WorkspaceMember,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.workspacesService.updateMemberRole(
      workspaceId,
      actor,
      memberId,
      dto,
    );
  }

  @UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
  @WorkspaceRoles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Delete(':workspaceId/members/:memberId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeMember(
    @Param('workspaceId') workspaceId: string,
    @CurrentWorkspaceMember() actor: WorkspaceMember,
    @Param('memberId') memberId: string,
  ): Promise<void> {
    await this.workspacesService.removeMember(workspaceId, actor, memberId);
  }
}
