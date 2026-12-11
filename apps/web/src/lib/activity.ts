import {
  issuePriorityLabels,
  issueStatusLabels,
  issueTypeLabels,
} from "./issues";
import type { Activity, ActivityChange } from "./types";

const fieldLabels: Record<ActivityChange["field"], string> = {
  title: "title",
  description: "description",
  status: "status",
  priority: "priority",
  type: "type",
  assignee: "assignee",
};

function formatValue(
  field: ActivityChange["field"],
  value: string | null | undefined,
): string {
  if (value === null || value === undefined) return "none";

  switch (field) {
    case "status":
      return (
        issueStatusLabels[value as keyof typeof issueStatusLabels] ?? value
      );
    case "priority":
      return (
        issuePriorityLabels[value as keyof typeof issuePriorityLabels] ?? value
      );
    case "type":
      return issueTypeLabels[value as keyof typeof issueTypeLabels] ?? value;
    default:
      return value;
  }
}

function describeChange(change: ActivityChange): string {
  if (change.field === "assignee") {
    if (!change.from && change.to) return `assigned to ${change.to}`;
    if (change.from && !change.to) return "unassigned";
    if (change.from && change.to) {
      return `reassigned from ${change.from} to ${change.to}`;
    }
    return fieldLabels.assignee;
  }

  const label = fieldLabels[change.field];
  if (change.from === undefined && change.to === undefined) return label;

  return `${label} from ${formatValue(change.field, change.from)} to ${formatValue(
    change.field,
    change.to,
  )}`;
}

export function describeActivity(activity: Activity): string {
  const metadata = activity.metadata ?? {};

  switch (activity.type) {
    case "ISSUE_CREATED":
      return "created this issue";
    case "ISSUE_UPDATED": {
      const changes = metadata.changes ?? [];
      if (changes.length === 0) return "updated this issue";
      return `changed ${changes.map(describeChange).join(", ")}`;
    }
    case "COMMENT_CREATED":
      return metadata.excerpt
        ? `added a comment: "${metadata.excerpt}"`
        : "added a comment";
    case "COMMENT_UPDATED":
      return metadata.excerpt
        ? `edited a comment: "${metadata.excerpt}"`
        : "edited a comment";
    case "COMMENT_DELETED":
      return metadata.excerpt
        ? `deleted a comment: "${metadata.excerpt}"`
        : "deleted a comment";
  }
}
