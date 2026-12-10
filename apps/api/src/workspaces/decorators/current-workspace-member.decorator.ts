import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { WorkspaceMember } from '@prisma/client';

export const CurrentWorkspaceMember = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): WorkspaceMember => {
    const request = ctx
      .switchToHttp()
      .getRequest<{ workspaceMember: WorkspaceMember }>();
    return request.workspaceMember;
  },
);
