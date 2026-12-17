import type { ReactNode } from "react";
import { Input, Label, Select } from "@/components/ui";
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  ISSUE_TYPES,
  issuePriorityLabels,
  issueStatusLabels,
  issueTypeLabels,
} from "@/lib/issues";
import type { Issue, WorkspaceMember } from "@/lib/types";

import { DescriptionEditor } from "@/components/description-editor";

type IssueDraft = Pick<Issue, "title" | "status" | "type" | "priority"> & {
  description: string;
  descriptionDoc: NonNullable<Issue["descriptionDoc"]> | null;
  assigneeId: string;
};

export const emptyIssueDraft: IssueDraft = {
  title: "",
  description: "",
  descriptionDoc: null,
  status: "BACKLOG",
  type: "TASK",
  priority: "MEDIUM",
  assigneeId: "",
};

export function IssueFormFields({
  mode,
  draft,
  onChange,
  members,
  descriptionSlot,
}: {
  mode: "create" | "edit";
  draft: IssueDraft;
  onChange: (draft: IssueDraft) => void;
  members: WorkspaceMember[];
  descriptionSlot?: ReactNode;
}) {
  function update<K extends keyof IssueDraft>(field: K, value: IssueDraft[K]) {
    onChange({ ...draft, [field]: value });
  }

  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_14rem]">
      <div className="min-w-0 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor={`${mode}-title`}>Title</Label>
          <Input
            id={`${mode}-title`}
            className="font-semibold"
            required
            maxLength={200}
            placeholder="Short summary"
            value={draft.title}
            onChange={(event) => update("title", event.target.value)}
          />
        </div>
        {descriptionSlot ?? (
          <div className="space-y-1.5">
            <Label htmlFor={`${mode}-description`}>
              Description{mode === "create" && " (optional)"}
            </Label>
            <DescriptionEditor
              id={`${mode}-description`}
              text={draft.description}
              document={draft.descriptionDoc}
              onChange={(description, descriptionDoc) =>
                onChange({ ...draft, description, descriptionDoc })
              }
            />
          </div>
        )}
      </div>
      <fieldset className="grid min-w-0 grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 md:grid-cols-1">
        <legend className="sr-only">Issue properties</legend>
        <div className="space-y-1">
          <Label htmlFor={`${mode}-status`}>Status</Label>
          <Select
            id={`${mode}-status`}
            className="w-full"
            value={draft.status}
            onChange={(event) =>
              update("status", event.target.value as Issue["status"])
            }
          >
            {ISSUE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {issueStatusLabels[status]}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${mode}-priority`}>Priority</Label>
          <Select
            id={`${mode}-priority`}
            className="w-full"
            value={draft.priority}
            onChange={(event) =>
              update("priority", event.target.value as Issue["priority"])
            }
          >
            {ISSUE_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {issuePriorityLabels[priority]}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${mode}-type`}>Type</Label>
          <Select
            id={`${mode}-type`}
            className="w-full"
            value={draft.type}
            onChange={(event) =>
              update("type", event.target.value as Issue["type"])
            }
          >
            {ISSUE_TYPES.map((type) => (
              <option key={type} value={type}>
                {issueTypeLabels[type]}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-w-0 space-y-1">
          <Label htmlFor={`${mode}-assignee`}>Assignee</Label>
          <Select
            id={`${mode}-assignee`}
            className="w-full"
            value={draft.assigneeId}
            onChange={(event) => update("assigneeId", event.target.value)}
          >
            <option value="">Unassigned</option>
            {members.map(({ user }) => (
              <option key={user.id} value={user.id}>
                {user.email}
              </option>
            ))}
          </Select>
        </div>
      </fieldset>
    </div>
  );
}
