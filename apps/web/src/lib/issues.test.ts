import {
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  ISSUE_TYPES,
  issuePriorityLabels,
  issuePriorityTones,
  issueStatusLabels,
  issueStatusTones,
  issueTypeLabels,
  issueTypeTones,
} from "./issues";

describe("issue option lists", () => {
  it("exposes the supported statuses in board order", () => {
    expect(ISSUE_STATUSES).toEqual([
      "BACKLOG",
      "TODO",
      "IN_PROGRESS",
      "IN_REVIEW",
      "DONE",
    ]);
  });

  it("exposes priorities and types", () => {
    expect(ISSUE_PRIORITIES).toEqual(["LOW", "MEDIUM", "HIGH", "URGENT"]);
    expect(ISSUE_TYPES).toEqual(["TASK", "BUG", "STORY"]);
  });
});

describe("issue presentation maps", () => {
  it("defines a label for every status, priority, and type", () => {
    expect(Object.keys(issueStatusLabels).sort()).toEqual(
      [...ISSUE_STATUSES].sort(),
    );
    expect(Object.keys(issuePriorityLabels).sort()).toEqual(
      [...ISSUE_PRIORITIES].sort(),
    );
    expect(Object.keys(issueTypeLabels).sort()).toEqual([...ISSUE_TYPES].sort());
  });

  it("defines a tone for every status, priority, and type", () => {
    expect(Object.keys(issueStatusTones).sort()).toEqual(
      [...ISSUE_STATUSES].sort(),
    );
    expect(Object.keys(issuePriorityTones).sort()).toEqual(
      [...ISSUE_PRIORITIES].sort(),
    );
    expect(Object.keys(issueTypeTones).sort()).toEqual([...ISSUE_TYPES].sort());
  });

  it("uses human-readable labels", () => {
    expect(issueStatusLabels.IN_PROGRESS).toBe("In progress");
    expect(issuePriorityLabels.URGENT).toBe("Urgent");
    expect(issueTypeLabels.STORY).toBe("Story");
  });
});
