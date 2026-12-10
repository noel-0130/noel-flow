import { WorkspaceRole } from '@prisma/client';
import { IsIn } from 'class-validator';

export class UpdateMemberRoleDto {
  @IsIn([WorkspaceRole.ADMIN, WorkspaceRole.MEMBER])
  role!: WorkspaceRole;
}
