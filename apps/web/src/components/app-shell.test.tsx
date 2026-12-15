import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "./app-shell";
import { useAuth } from "@/lib/auth-context";
import { usePathname, useRouter } from "next/navigation";
import { projectsApi } from "@/lib/api";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
}));

jest.mock("@/lib/api", () => ({
  workspacesApi: { list: async () => [{ id: "a", name: "Studio" }, { id: "b", name: "Ops" }] },
  projectsApi: { list: jest.fn() },
}));

jest.mock("@/lib/auth-context", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/components/notifications-menu", () => ({
  NotificationsMenu: () => <div>notifications menu</div>,
}));

const mockedUseRouter = useRouter as jest.Mock;
const mockedUseAuth = useAuth as jest.Mock;

const replace = jest.fn();
const push = jest.fn();
const logout = jest.fn();

beforeEach(() => {
  replace.mockReset();
  logout.mockReset();
  mockedUseRouter.mockReturnValue({ replace, push });
  jest.mocked(usePathname).mockReturnValue("/workspaces");
  (projectsApi.list as jest.Mock).mockReset().mockResolvedValue([]);
  mockedUseAuth.mockReturnValue({
    user: { id: "user-1", email: "owner@example.com" },
    logout,
  });
});

describe("AppShell", () => {
  it("renders the current user, navigation, and children", async () => {
    render(
      <AppShell>
        <p>page content</p>
      </AppShell>,
    );

    expect(screen.getByText("owner@example.com")).toBeInTheDocument();
    expect(screen.getByText("notifications menu")).toBeInTheDocument();
    expect(screen.getByText("page content")).toBeInTheDocument();
    await screen.findByRole("option", { name: "Studio" });
    expect(screen.getByRole("link", { name: "DevFlow" })).toHaveAttribute(
      "href",
      "/workspaces",
    );
  });

  it("links the active project and drops its links when switching workspaces", async () => {
    jest.mocked(usePathname).mockReturnValue("/workspaces/a/projects/p");
    (projectsApi.list as jest.Mock).mockResolvedValueOnce([{ id: "p", key: "WEB", name: "Portal" }]);
    const { rerender } = render(<AppShell>content</AppShell>);
    const project = await screen.findByRole("link", { name: /Portal/ });
    expect(project).toHaveAttribute("href", "/workspaces/a/projects/p");
    expect(project).toHaveAttribute("aria-current", "page");
    expect(within(screen.getByLabelText("Breadcrumb")).getByText("Portal")).toBeVisible();
    await userEvent.selectOptions(screen.getByLabelText("Switch workspace"), "b");
    expect(push).toHaveBeenCalledWith("/workspaces/b");
    jest.mocked(usePathname).mockReturnValue("/workspaces/b");
    rerender(<AppShell>content</AppShell>);
    expect(screen.queryByRole("link", { name: /Portal/ })).toBeNull();
    expect(await screen.findByText("No projects yet")).toBeVisible();
  });

  it("keeps the workspace accessible when projects fail to load", async () => {
    jest.mocked(usePathname).mockReturnValue("/workspaces/a");
    (projectsApi.list as jest.Mock).mockRejectedValueOnce(new Error("Offline"));
    render(<AppShell>content</AppShell>);
    await userEvent.click(await screen.findByRole("button", { name: "Retry navigation" }));
    expect(await screen.findByText("No projects yet")).toBeVisible();
  });

  it("collapses and restores desktop navigation", async () => {
    render(<AppShell>content</AppShell>);
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(screen.queryByLabelText("Switch workspace")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(await screen.findByLabelText("Switch workspace")).toBeVisible();
  });

  it("returns focus to the mobile opener when the drawer closes", async () => {
    // jsdom has no native modal dialog implementation.
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
    render(<AppShell>content</AppShell>);
    const opener = screen.getByRole("button", { name: "Open navigation" });
    await userEvent.click(opener);
    expect(screen.getByRole("dialog")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Close navigation" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("logs out and redirects to the login page", async () => {
    const browser = userEvent.setup();
    logout.mockResolvedValue(undefined);

    render(
      <AppShell>
        <p>page content</p>
      </AppShell>,
    );

    await browser.click(screen.getByRole("button", { name: "Sign out" }));

    expect(logout).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  });
});
