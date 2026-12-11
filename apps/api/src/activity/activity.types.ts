import { ActivityType } from "@prisma/client";

export type ActivityChangeField =
  "title" | "description" | "status" | "priority" | "type" | "assignee";

export type ActivityChange = {
  field: ActivityChangeField;
  from?: string | null;
  to?: string | null;
};

export type ActivityMetadata = {
  number?: number;
  title?: string;
  changes?: ActivityChange[];
  commentId?: string;
  excerpt?: string;
};

export type ActivityInput = {
  workspaceId: string;
  projectId: string;
  issueId: string;
  actorId: string;
  type: ActivityType;
  metadata?: ActivityMetadata;
};
