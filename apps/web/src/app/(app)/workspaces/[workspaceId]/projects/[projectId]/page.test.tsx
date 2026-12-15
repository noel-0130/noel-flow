import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProjectIssuesPage from "./page";
import { issuesApi } from "@/lib/api";

let query = "issue=outside-page";
const replace = jest.fn();

jest.mock("next/navigation", () => ({
  useParams: () => ({ workspaceId: "workspace-1", projectId: "project-1" }),
  useSearchParams: () => new URLSearchParams(query),
  usePathname: () => "/workspaces/workspace-1/projects/project-1",
  useRouter: () => ({ replace }),
}));
jest.mock("@/lib/auth-context", () => ({ useAuth: () => ({ user: { id: "owner" } }) }));
jest.mock("@/lib/realtime", () => ({
  createProjectSocket: () => ({ on: jest.fn(), emit: jest.fn(), connect: jest.fn(), removeAllListeners: jest.fn(), disconnect: jest.fn() }),
}));
jest.mock("@/lib/api", () => ({
  ApiError: class extends Error {},
  projectsApi: { get: jest.fn(async () => ({ id: "project-1", key: "WEB", name: "Portal" })) },
  workspacesApi: {
    get: jest.fn(async () => ({ name: "Studio" })),
    listMembers: jest.fn(async () => []),
    list: jest.fn(async () => [{ id: "workspace-1", role: "OWNER" }]),
  },
  issuesApi: { list: jest.fn(async () => ({ items: [], total: 0 })), get: jest.fn() },
  commentsApi: { list: jest.fn(async () => ({ items: [{ id: "comment-1", authorId: "other", author: { email: "sam@example.com" }, body: "Please check the validation.", createdAt: "2026-12-15T10:00:00Z" }], total: 1 })) },
  activityApi: { list: jest.fn(async () => ({ items: [], total: 0 })) },
}));

const issue = {
  id: "outside-page", projectId: "project-1", number: 30,
  title: "Fix checkout validation", description: "Check invalid inputs",
  status: "IN_REVIEW" as const, priority: "HIGH" as const, type: "BUG" as const,
  reporterId: "owner", assigneeId: null, assignee: null,
  reporter: { id: "owner", email: "owner@example.com" },
  createdAt: "2026-12-15T10:00:00Z", updatedAt: "2026-12-15T10:00:00Z",
};

beforeEach(() => {
  query = "issue=outside-page";
  replace.mockReset();
  jest.mocked(issuesApi.get).mockReset().mockResolvedValue(issue);
});

it("opens a linked ticket outside the current list with its comments", async () => {
  render(<ProjectIssuesPage />);
  expect(await screen.findByRole("dialog", { name: "Issue WEB-30" })).toBeInTheDocument();
  expect(screen.getByLabelText("Title")).toHaveValue("Fix checkout validation");
  expect(await screen.findByText("Please check the validation.")).toBeInTheDocument();
});

it("shows an error and can retry a deleted or inaccessible ticket", async () => {
  jest.mocked(issuesApi.get).mockRejectedValueOnce(new Error("Issue not found"));
  render(<ProjectIssuesPage />);
  expect(await screen.findByText(/Unable to open this ticket/)).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Retry ticket" }));
  expect(await screen.findByRole("dialog", { name: "Issue WEB-30" })).toBeInTheDocument();
});

it("switches tickets when another notification changes the query on the same page", async () => {
  const { rerender } = render(<ProjectIssuesPage />);
  await screen.findByRole("dialog", { name: "Issue WEB-30" });
  query = "issue=another-ticket";
  jest.mocked(issuesApi.get).mockResolvedValue({ ...issue, id: "another-ticket", number: 31, title: "Review invoice totals" });
  rerender(<ProjectIssuesPage />);
  expect(await screen.findByRole("dialog", { name: "Issue WEB-31" })).toBeInTheDocument();
  expect(screen.getByLabelText("Title")).toHaveValue("Review invoice totals");
});

it("removes the ticket query on close while preserving unrelated parameters", async () => {
  query = "issue=outside-page&view=board";
  render(<ProjectIssuesPage />);
  await screen.findByRole("dialog", { name: "Issue WEB-30" });
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/workspaces/workspace-1/projects/project-1?view=board", { scroll: false }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
