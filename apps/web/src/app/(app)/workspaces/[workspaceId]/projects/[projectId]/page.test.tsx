import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProjectIssuesPage from "./page";
import IssuePage from "./issues/[issueId]/page";
import { issuesApi } from "@/lib/api";

let query = "";
let routeIssueId = "outside-page";
const replace = jest.fn();

jest.mock("next/navigation", () => ({
  useParams: () => ({ workspaceId: "workspace-1", projectId: "project-1", issueId: routeIssueId }),
  useSearchParams: () => new URLSearchParams(query),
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
  issuesApi: { list: jest.fn(async () => ({ items: [], total: 0, take: 20, skip: 0 })), get: jest.fn(), update: jest.fn() },
  commentsApi: { list: jest.fn(async () => ({ items: [{ id: "comment-1", authorId: "other", author: { email: "sam@example.com" }, body: "Please check the validation.", createdAt: "2026-12-15T10:00:00Z" }], total: 1 })) },
  activityApi: { list: jest.fn(async () => ({ items: [], total: 0, take: 20, skip: 0 })) },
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
  query = "";
  routeIssueId = "outside-page";
  jest.mocked(issuesApi.list).mockResolvedValue({ items: [], total: 0, take: 20, skip: 0 });
  replace.mockReset();
  jest.mocked(issuesApi.get).mockReset().mockResolvedValue(issue);
});

it("opens a direct issue page with its comments without fetching the project issue list", async () => {
  render(<IssuePage />);
  expect(await screen.findByRole("heading", { name: "Fix checkout validation" })).toBeInTheDocument();
  expect(issuesApi.get).toHaveBeenCalledWith("workspace-1", "project-1", "outside-page");
  expect(issuesApi.list).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Title")).toHaveValue("Fix checkout validation");
  expect(await screen.findByText("Please check the validation.")).toBeInTheDocument();
});

it("shows an error and can retry a deleted or inaccessible ticket", async () => {
  jest.mocked(issuesApi.get).mockRejectedValueOnce(new Error("Issue not found"));
  render(<IssuePage />);
  expect(await screen.findByText(/Unable to open this ticket/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Retry ticket" }));
  expect(await screen.findByRole("heading", { name: "Fix checkout validation" })).toBeInTheDocument();
});

it("loads a different issue when navigating between detail routes", async () => {
  const { rerender } = render(<IssuePage />);
  await screen.findByRole("heading", { name: "Fix checkout validation" });
  routeIssueId = "another-ticket";
  jest.mocked(issuesApi.get).mockResolvedValue({ ...issue, id: "another-ticket", number: 31, title: "Review invoice totals" });
  rerender(<IssuePage />);
  expect(await screen.findByRole("heading", { name: "Review invoice totals" })).toBeInTheDocument();
  expect(screen.getByLabelText("Title")).toHaveValue("Review invoice totals");
});

it("redirects existing issue links to the detail route and preserves unrelated parameters", async () => {
  query = "issue=outside-page&view=board";
  render(<ProjectIssuesPage />);
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/workspaces/workspace-1/projects/project-1/issues/outside-page?view=board"));
});

it("links to the detail route from the list and board and shows a dismissible preview", async () => {
  jest.mocked(issuesApi.list).mockResolvedValue({ items: [issue], total: 1, take: 20, skip: 0 });
  const browser = userEvent.setup();
  render(<ProjectIssuesPage />);
  const path = "/workspaces/workspace-1/projects/project-1/issues/outside-page";
  const listLink = await screen.findByRole("link", { name: /Fix checkout validation/ });
  expect(listLink).toHaveAttribute("href", path);
  await browser.hover(listLink);
  const preview = await screen.findByRole("tooltip");
  expect(preview).toHaveTextContent("In review");
  expect(preview).toHaveTextContent("High");
  await browser.keyboard("{Escape}");
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

  await browser.click(screen.getByRole("button", { name: "Board" }));
  expect(await screen.findByRole("link", { name: /Fix checkout validation/ })).toHaveAttribute("href", path);
});

it("saves edits while staying on the issue page", async () => {
  jest.mocked(issuesApi.update).mockResolvedValue({ ...issue, title: "Updated checkout title" });
  const browser = userEvent.setup();
  render(<IssuePage />);
  const field = await screen.findByLabelText("Title");
  await browser.clear(field);
  await browser.type(field, "Updated checkout title");
  await browser.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("heading", { name: "Updated checkout title" })).toBeInTheDocument();
  expect(issuesApi.update).toHaveBeenCalledWith("workspace-1", "project-1", "outside-page", expect.objectContaining({ title: "Updated checkout title" }));
  expect(replace).not.toHaveBeenCalled();
});
