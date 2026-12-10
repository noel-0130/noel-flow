import { WorkspaceRole } from '@prisma/client';
import { IsEmail, IsIn, IsOptional, MaxLength } from 'class-validator';

export class AddMemberDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsOptional()
  @IsIn([WorkspaceRole.ADMIN, WorkspaceRole.MEMBER])
  role?: WorkspaceRole;
}
