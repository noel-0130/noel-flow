import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "./auth-context";
import { authApi } from "./api";
import { tokenStore } from "./tokens";
import type { AuthResult, User } from "./types";

jest.mock("./api", () => ({
  authApi: {
    login: jest.fn(),
    register: jest.fn(),
    me: jest.fn(),
    logout: jest.fn(),
  },
}));

const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;

const user: User = {
  id: "user-1",
  email: "owner@example.com",
  role: "USER",
  createdAt: "2026-12-12T12:00:00.000Z",
};

const authResult: AuthResult = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  user,
};

function Harness() {
  const { status, user: currentUser, login, register, logout } = useAuth();

  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="user">{currentUser?.email ?? "none"}</span>
      <button onClick={() => void login("owner@example.com", "Password123!")}>
        login
      </button>
      <button
        onClick={() => void register("owner@example.com", "Password123!")}
      >
        register
      </button>
      <button onClick={() => void logout()}>logout</button>
    </div>
  );
}

function renderProvider() {
  return render(
    <AuthProvider>
      <Harness />
    </AuthProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  mockedAuthApi.login.mockReset();
  mockedAuthApi.register.mockReset();
  mockedAuthApi.me.mockReset();
  mockedAuthApi.logout.mockReset();
});

describe("AuthProvider session restore", () => {
  it("becomes unauthenticated when no tokens are stored", async () => {
    renderProvider();

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(mockedAuthApi.me).not.toHaveBeenCalled();
  });

  it("restores a session from stored tokens", async () => {
    tokenStore.set("access-1", "refresh-1");
    mockedAuthApi.me.mockResolvedValue(user);

    renderProvider();

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    expect(screen.getByTestId("user")).toHaveTextContent("owner@example.com");
    expect(mockedAuthApi.me).toHaveBeenCalledTimes(1);
  });

  it("clears an invalid stored session", async () => {
    tokenStore.set("access-1", "refresh-1");
    mockedAuthApi.me.mockRejectedValue(new Error("Unauthorized"));

    renderProvider();

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(tokenStore.get()).toEqual({
      accessToken: null,
      refreshToken: null,
    });
  });

  it("reacts when tokens are cleared elsewhere", async () => {
    tokenStore.set("access-1", "refresh-1");
    mockedAuthApi.me.mockResolvedValue(user);

    renderProvider();

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );

    act(() => {
      tokenStore.clear();
    });

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(screen.getByTestId("user")).toHaveTextContent("none");
  });
});

describe("AuthProvider auth actions", () => {
  it("logs in and persists the returned tokens", async () => {
    const browser = userEvent.setup();
    mockedAuthApi.login.mockResolvedValue(authResult);

    renderProvider();
    await browser.click(screen.getByRole("button", { name: "login" }));

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    expect(mockedAuthApi.login).toHaveBeenCalledWith(
      "owner@example.com",
      "Password123!",
    );
    expect(tokenStore.get()).toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-1",
    });
    expect(screen.getByTestId("user")).toHaveTextContent("owner@example.com");
  });

  it("registers and persists the returned tokens", async () => {
    const browser = userEvent.setup();
    mockedAuthApi.register.mockResolvedValue(authResult);

    renderProvider();
    await browser.click(screen.getByRole("button", { name: "register" }));

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    expect(mockedAuthApi.register).toHaveBeenCalledWith(
      "owner@example.com",
      "Password123!",
    );
    expect(tokenStore.get()).toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-1",
    });
  });

  it("logs out, revokes the refresh token, and clears local state", async () => {
    const browser = userEvent.setup();
    tokenStore.set("access-1", "refresh-1");
    mockedAuthApi.me.mockResolvedValue(user);
    mockedAuthApi.logout.mockResolvedValue({ success: true });

    renderProvider();
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );

    await browser.click(screen.getByRole("button", { name: "logout" }));

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(mockedAuthApi.logout).toHaveBeenCalledWith("refresh-1");
    expect(tokenStore.get()).toEqual({
      accessToken: null,
      refreshToken: null,
    });
  });

  it("still logs out when the revoke request fails", async () => {
    const browser = userEvent.setup();
    tokenStore.set("access-1", "refresh-1");
    mockedAuthApi.me.mockResolvedValue(user);
    mockedAuthApi.logout.mockRejectedValue(new Error("Network down"));

    renderProvider();
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );

    await browser.click(screen.getByRole("button", { name: "logout" }));

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(tokenStore.get()).toEqual({
      accessToken: null,
      refreshToken: null,
    });
  });
});

describe("useAuth", () => {
  it("throws when used outside of an AuthProvider", () => {
    function Outside() {
      useAuth();
      return null;
    }

    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    expect(() => render(<Outside />)).toThrow(
      "useAuth must be used within an AuthProvider",
    );

    consoleError.mockRestore();
  });
});
