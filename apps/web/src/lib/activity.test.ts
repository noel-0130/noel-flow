import { describeActivity } from "./activity";
import type { Activity, ActivityMetadata, ActivityType } from "./types";

function activity(
  type: ActivityType,
  metadata: ActivityMetadata = {},
): Activity {
  return {
    id: "activity-1",
    workspaceId: "workspace-1",
    projectId: "project-1",
    issueId: "issue-1",
    actorId: "user-1",
    type,
    metadata,
    createdAt: "2026-12-12T12:00:00.000Z",
    actor: { id: "user-1", email: "owner@example.com" },
  };
}

describe("describeActivity", () => {
  it("describes issue creation", () => {
    expect(describeActivity(activity("ISSUE_CREATED"))).toBe(
      "created this issue",
    );
  });

  it("describes an update without recorded changes", () => {
    expect(describeActivity(activity("ISSUE_UPDATED"))).toBe(
      "updated this issue",
    );
    expect(
      describeActivity(activity("ISSUE_UPDATED", { changes: [] })),
    ).toBe("updated this issue");
  });

  it("formats status changes with human labels", () => {
    expect(
      describeActivity(
        activity("ISSUE_UPDATED", {
          changes: [{ field: "status", from: "BACKLOG", to: "IN_PROGRESS" }],
        }),
      ),
    ).toBe("changed status from Backlog to In progress");
  });

  it("joins multiple changes", () => {
    expect(
      describeActivity(
        activity("ISSUE_UPDATED", {
          changes: [
            { field: "title", from: "Old title", to: "New title" },
            { field: "priority", from: "LOW", to: "URGENT" },
          ],
        }),
      ),
    ).toBe(
      "changed title from Old title to New title, priority from Low to Urgent",
    );
  });

  it("falls back to the field label when values are missing", () => {
    expect(
      describeActivity(
        activity("ISSUE_UPDATED", { changes: [{ field: "title" }] }),
      ),
    ).toBe("changed title");
  });

  it("renders null values as none", () => {
    expect(
      describeActivity(
        activity("ISSUE_UPDATED", {
          changes: [{ field: "status", from: null, to: "DONE" }],
        }),
      ),
    ).toBe("changed status from none to Done");
  });

  it("passes through values it cannot map", () => {
    expect(
      describeActivity(
        activity("ISSUE_UPDATED", {
          changes: [{ field: "status", from: "ARCHIVED", to: "DONE" }],
        }),
      ),
    ).toBe("changed status from ARCHIVED to Done");
  });

  describe("assignee changes", () => {
    it("describes an assignment", () => {
      expect(
        describeActivity(
          activity("ISSUE_UPDATED", {
            changes: [{ field: "assignee", from: null, to: "dev@example.com" }],
          }),
        ),
      ).toBe("changed assigned to dev@example.com");
    });

    it("describes an unassignment", () => {
      expect(
        describeActivity(
          activity("ISSUE_UPDATED", {
            changes: [{ field: "assignee", from: "dev@example.com", to: null }],
          }),
        ),
      ).toBe("changed unassigned");
    });

    it("describes a reassignment", () => {
      expect(
        describeActivity(
          activity("ISSUE_UPDATED", {
            changes: [
              {
                field: "assignee",
                from: "dev@example.com",
                to: "lead@example.com",
              },
            ],
          }),
        ),
      ).toBe("changed reassigned from dev@example.com to lead@example.com");
    });

    it("falls back when both values are missing", () => {
      expect(
        describeActivity(
          activity("ISSUE_UPDATED", { changes: [{ field: "assignee" }] }),
        ),
      ).toBe("changed assignee");
    });
  });

  it("describes comment creation with and without an excerpt", () => {
    expect(
      describeActivity(
        activity("COMMENT_CREATED", { excerpt: "Looks good" }),
      ),
    ).toBe('added a comment: "Looks good"');
    expect(describeActivity(activity("COMMENT_CREATED"))).toBe(
      "added a comment",
    );
  });

  it("describes comment edits", () => {
    expect(
      describeActivity(activity("COMMENT_UPDATED", { excerpt: "Fixed typo" })),
    ).toBe('edited a comment: "Fixed typo"');
    expect(describeActivity(activity("COMMENT_UPDATED"))).toBe(
      "edited a comment",
    );
  });

  it("describes comment deletion", () => {
    expect(
      describeActivity(activity("COMMENT_DELETED", { excerpt: "Old note" })),
    ).toBe('deleted a comment: "Old note"');
    expect(describeActivity(activity("COMMENT_DELETED"))).toBe(
      "deleted a comment",
    );
  });
});
