import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import WorkspacesPage from "./page";
import { ApiError, workspacesApi } from "@/lib/api";
import { useRouter } from "next/navigation";
import type { Workspace, WorkspaceListItem } from "@/lib/types";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return {
    ...actual,
    workspacesApi: {
      list: jest.fn(),
      create: jest.fn(),
    },
  };
});

const mockedApi = workspacesApi as jest.Mocked<typeof workspacesApi>;
const mockedUseRouter = useRouter as jest.Mock;

const push = jest.fn();

const createdAt = new Date(2026, 11, 12, 12, 0, 0).toISOString();

const workspace: WorkspaceListItem = {
  id: "workspace-1",
  name: "Acme",
  slug: "acme",
  ownerId: "user-1",
  role: "OWNER",
  memberCount: 3,
  projectCount: 2,
  createdAt,
  updatedAt: createdAt,
};

const createdWorkspace: Workspace = {
  id: "workspace-2",
  name: "New team",
  slug: "new-team",
  ownerId: "user-1",
  createdAt,
  updatedAt: createdAt,
};

beforeEach(() => {
  push.mockReset();
  mockedUseRouter.mockReturnValue({ push });
  mockedApi.list.mockReset();
  mockedApi.create.mockReset();
});

describe("WorkspacesPage", () => {
  it("loads and renders the workspace list", async () => {
    mockedApi.list.mockResolvedValue([workspace]);

    render(<WorkspacesPage />);

    expect(screen.getByText("Loading workspaces...")).toBeInTheDocument();
    expect(await screen.findByText("Acme")).toBeInTheDocument();
    expect(screen.getByText("acme")).toBeInTheDocument();
    expect(screen.getByText("OWNER")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Updated Dec 12, 2026")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Acme/ })).toHaveAttribute(
      "href",
      "/workspaces/workspace-1",
    );
  });

  it("filters workspaces and clears a search with no matches", async () => {
    mockedApi.list.mockResolvedValue([workspace]);
    render(<WorkspacesPage />);
    await screen.findByText("Acme");
    await userEvent.type(screen.getByRole("searchbox"), "other");
    expect(screen.queryByText("Acme")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByText("Acme")).toBeVisible();
  });

  it("shows an empty state when there are no workspaces", async () => {
    mockedApi.list.mockResolvedValue([]);

    render(<WorkspacesPage />);

    expect(await screen.findByText("No workspaces yet")).toBeInTheDocument();
  });

  it("shows a load error and retries", async () => {
    const browser = userEvent.setup();
    mockedApi.list
      .mockRejectedValueOnce(new ApiError(500, "Failed to load"))
      .mockResolvedValueOnce([]);

    render(<WorkspacesPage />);

    expect(await screen.findByText("Failed to load")).toBeInTheDocument();
    await browser.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("No workspaces yet")).toBeInTheDocument();
    expect(mockedApi.list).toHaveBeenCalledTimes(2);
  });

  it("creates a workspace with a trimmed name and navigates to it", async () => {
    const browser = userEvent.setup();
    mockedApi.list.mockResolvedValue([]);
    mockedApi.create.mockResolvedValue(createdWorkspace);

    render(<WorkspacesPage />);
    await screen.findByText("No workspaces yet");

    await browser.click(screen.getByRole("button", { name: "New workspace" }));
    await browser.type(
      screen.getByRole("textbox", { name: "Workspace name" }),
      "  New team  ",
    );
    await browser.click(
      screen.getByRole("button", { name: "Create workspace" }),
    );

    await waitFor(() =>
      expect(mockedApi.create).toHaveBeenCalledWith("New team"),
    );
    expect(push).toHaveBeenCalledWith("/workspaces/workspace-2");
  });

  it("rejects an empty workspace name before calling the API", async () => {
    const browser = userEvent.setup();
    mockedApi.list.mockResolvedValue([]);

    render(<WorkspacesPage />);
    await screen.findByText("No workspaces yet");

    await browser.click(screen.getByRole("button", { name: "New workspace" }));
    await browser.type(
      screen.getByRole("textbox", { name: "Workspace name" }),
      "   ",
    );
    await browser.click(
      screen.getByRole("button", { name: "Create workspace" }),
    );

    expect(
      await screen.findByText("Workspace name is required"),
    ).toBeInTheDocument();
    expect(mockedApi.create).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("shows a create error without navigating", async () => {
    const browser = userEvent.setup();
    mockedApi.list.mockResolvedValue([]);
    mockedApi.create.mockRejectedValue(new ApiError(409, "Slug already taken"));

    render(<WorkspacesPage />);
    await screen.findByText("No workspaces yet");

    await browser.click(screen.getByRole("button", { name: "New workspace" }));
    await browser.type(
      screen.getByRole("textbox", { name: "Workspace name" }),
      "Acme",
    );
    await browser.click(
      screen.getByRole("button", { name: "Create workspace" }),
    );

    expect(await screen.findByText("Slug already taken")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});
