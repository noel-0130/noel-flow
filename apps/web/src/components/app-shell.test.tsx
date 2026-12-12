import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "./app-shell";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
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
const logout = jest.fn();

beforeEach(() => {
  replace.mockReset();
  logout.mockReset();
  mockedUseRouter.mockReturnValue({ replace });
  mockedUseAuth.mockReturnValue({
    user: { id: "user-1", email: "owner@example.com" },
    logout,
  });
});

describe("AppShell", () => {
  it("renders the current user, navigation, and children", () => {
    render(
      <AppShell>
        <p>page content</p>
      </AppShell>,
    );

    expect(screen.getByText("owner@example.com")).toBeInTheDocument();
    expect(screen.getByText("notifications menu")).toBeInTheDocument();
    expect(screen.getByText("page content")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "DevFlow" })).toHaveAttribute(
      "href",
      "/workspaces",
    );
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
