import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthForm } from "./auth-form";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import type { AuthResult } from "@/lib/types";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("@/lib/auth-context", () => ({
  useAuth: jest.fn(),
}));

const mockedUseRouter = useRouter as jest.Mock;
const mockedUseAuth = useAuth as jest.Mock;

const replace = jest.fn();
const login = jest.fn();
const register = jest.fn();

const authResult: AuthResult = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  user: {
    id: "user-1",
    email: "owner@example.com",
    role: "USER",
    createdAt: "2026-12-12T12:00:00.000Z",
  },
};

beforeEach(() => {
  replace.mockReset();
  login.mockReset();
  register.mockReset();
  mockedUseRouter.mockReturnValue({ replace });
  mockedUseAuth.mockReturnValue({
    status: "unauthenticated",
    login,
    register,
  });
});

describe("AuthForm rendering", () => {
  it("renders the login variant", () => {
    render(<AuthForm mode="login" />);

    const password = screen.getByLabelText("Password");
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(password).toHaveAttribute("minlength", "1");
    expect(password).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create one" })).toHaveAttribute(
      "href",
      "/register",
    );
  });

  it("renders the register variant", () => {
    render(<AuthForm mode="register" />);

    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("minlength", "8");
    expect(password).toHaveAttribute("autocomplete", "new-password");
    expect(password).toHaveAttribute("placeholder", "At least 8 characters");
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("redirects an already authenticated visitor", async () => {
    mockedUseAuth.mockReturnValue({
      status: "authenticated",
      login,
      register,
    });

    render(<AuthForm mode="login" />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/workspaces"));
  });
});

describe("AuthForm submission", () => {
  it("logs in with the entered credentials and redirects", async () => {
    const browser = userEvent.setup();
    login.mockResolvedValue(authResult);

    render(<AuthForm mode="login" />);
    await browser.type(screen.getByLabelText("Email"), "owner@example.com");
    await browser.type(screen.getByLabelText("Password"), "Password123!");
    await browser.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith("owner@example.com", "Password123!"),
    );
    expect(replace).toHaveBeenCalledWith("/workspaces");
  });

  it("registers with the entered credentials and redirects", async () => {
    const browser = userEvent.setup();
    register.mockResolvedValue(authResult);

    render(<AuthForm mode="register" />);
    await browser.type(screen.getByLabelText("Email"), "owner@example.com");
    await browser.type(screen.getByLabelText("Password"), "Password123!");
    await browser.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(register).toHaveBeenCalledWith("owner@example.com", "Password123!"),
    );
    expect(replace).toHaveBeenCalledWith("/workspaces");
  });

  it("shows the API error and keeps the user on the page", async () => {
    const browser = userEvent.setup();
    login.mockRejectedValue(new ApiError(401, "Invalid email or password"));

    render(<AuthForm mode="login" />);
    await browser.type(screen.getByLabelText("Email"), "owner@example.com");
    await browser.type(screen.getByLabelText("Password"), "wrong");
    await browser.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText("Invalid email or password"),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows a generic message for unexpected failures", async () => {
    const browser = userEvent.setup();
    login.mockRejectedValue(new Error("Unexpected"));

    render(<AuthForm mode="login" />);
    await browser.type(screen.getByLabelText("Email"), "owner@example.com");
    await browser.type(screen.getByLabelText("Password"), "Password123!");
    await browser.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText("Something went wrong. Please try again."),
    ).toBeInTheDocument();
  });

  it("disables the submit button while the request is pending", async () => {
    const browser = userEvent.setup();
    let resolveLogin: (value: AuthResult) => void = () => undefined;
    login.mockReturnValue(
      new Promise<AuthResult>((resolve) => {
        resolveLogin = resolve;
      }),
    );

    render(<AuthForm mode="login" />);
    await browser.type(screen.getByLabelText("Email"), "owner@example.com");
    await browser.type(screen.getByLabelText("Password"), "Password123!");
    await browser.click(screen.getByRole("button", { name: "Sign in" }));

    const pending = screen.getByRole("button", { name: "Please wait..." });
    expect(pending).toBeDisabled();

    await act(async () => {
      resolveLogin(authResult);
    });

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/workspaces"));
  });
});
