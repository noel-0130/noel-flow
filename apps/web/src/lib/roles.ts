import type { WorkspaceRole } from "./types";

export const roleTones: Record<WorkspaceRole, "amber" | "blue" | "zinc"> = {
  OWNER: "amber",
  ADMIN: "blue",
  MEMBER: "zinc",
};
