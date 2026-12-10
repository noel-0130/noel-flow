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
} from '@nestjs/common';
import { WorkspaceMember } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthUser } from '../auth/types/auth-user.type';
import { CurrentWorkspaceMember } from '../workspaces/decorators/current-workspace-member.decorator';
import { WorkspaceMemberGuard } from '../workspaces/guards/workspace-member.guard';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { ListCommentsQueryDto } from './dto/list-comments-query.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

@Controller(
  'workspaces/:workspaceId/projects/:projectId/issues/:issueId/comments',
)
@UseGuards(JwtAuthGuard, WorkspaceMemberGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get()
  list(
    @Param('workspaceId') workspaceId: string,
    @Param('projectId') projectId: string,
    @Param('issueId') issueId: string,
    @Query() query: ListCommentsQueryDto,
  ) {
    return this.commentsService.list(workspaceId, projectId, issueId, query);
  }

  @Post()
  create(
    @Param('workspaceId') workspaceId: string,
    @Param('projectId') projectId: string,
    @Param('issueId') issueId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCommentDto,
  ) {
    return this.commentsService.create(
      workspaceId,
      projectId,
      issueId,
      user.id,
      dto,
    );
  }

  @Patch(':commentId')
  update(
    @Param('workspaceId') workspaceId: string,
    @Param('projectId') projectId: string,
    @Param('issueId') issueId: string,
    @Param('commentId') commentId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateCommentDto,
  ) {
    return this.commentsService.update(
      workspaceId,
      projectId,
      issueId,
      commentId,
      user.id,
      dto,
    );
  }

  @Delete(':commentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('workspaceId') workspaceId: string,
    @Param('projectId') projectId: string,
    @Param('issueId') issueId: string,
    @Param('commentId') commentId: string,
    @CurrentUser() user: AuthUser,
    @CurrentWorkspaceMember() member: WorkspaceMember,
  ): Promise<void> {
    await this.commentsService.remove(
      workspaceId,
      projectId,
      issueId,
      commentId,
      user.id,
      member.role,
    );
  }
}
