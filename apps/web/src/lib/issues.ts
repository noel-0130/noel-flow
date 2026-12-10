import type { IssuePriority, IssueStatus, IssueType } from "./types";

type Tone = "zinc" | "green" | "blue" | "amber" | "red";

export const ISSUE_STATUSES: IssueStatus[] = [
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
];

export const ISSUE_PRIORITIES: IssuePriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
];

export const ISSUE_TYPES: IssueType[] = ["TASK", "BUG", "STORY"];

export const issueStatusLabels: Record<IssueStatus, string> = {
  BACKLOG: "Backlog",
  TODO: "Todo",
  IN_PROGRESS: "In progress",
  IN_REVIEW: "In review",
  DONE: "Done",
};

export const issueStatusTones: Record<IssueStatus, Tone> = {
  BACKLOG: "zinc",
  TODO: "blue",
  IN_PROGRESS: "amber",
  IN_REVIEW: "blue",
  DONE: "green",
};

export const issuePriorityLabels: Record<IssuePriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export const issuePriorityTones: Record<IssuePriority, Tone> = {
  LOW: "zinc",
  MEDIUM: "blue",
  HIGH: "amber",
  URGENT: "red",
};

export const issueTypeLabels: Record<IssueType, string> = {
  TASK: "Task",
  BUG: "Bug",
  STORY: "Story",
};

export const issueTypeTones: Record<IssueType, Tone> = {
  TASK: "zinc",
  BUG: "red",
  STORY: "blue",
};
