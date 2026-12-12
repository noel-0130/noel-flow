import {
  API_URL,
  ApiError,
  activityApi,
  apiFetch,
  authApi,
  issuesApi,
  notificationsApi,
} from "./api";
import { tokenStore } from "./tokens";
import type { AuthResult } from "./types";

const fetchMock = jest.fn();
const originalFetch = global.fetch;

function response(body: unknown, status = 200, statusText = ""): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Response;
}

function failedResponse(
  body: unknown,
  status: number,
  statusText = "",
): Response {
  return response(body, status, statusText);
}

const authResult: AuthResult = {
  accessToken: "access-2",
  refreshToken: "refresh-2",
  user: {
    id: "user-1",
    email: "owner@example.com",
    role: "USER",
    createdAt: "2026-12-12T12:00:00.000Z",
  },
};

beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

describe("apiFetch", () => {
  it("sends the stored access token on authenticated requests", async () => {
    tokenStore.set("access-1", "refresh-1");
    fetchMock.mockResolvedValue(response({ ok: true }));

    await expect(apiFetch("/workspaces")).resolves.toEqual({ ok: true });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_URL}/workspaces`);
    expect(init).toMatchObject({
      method: "GET",
      headers: { Authorization: "Bearer access-1" },
    });
    expect(init.body).toBeUndefined();
  });

  it("omits the authorization header for public requests", async () => {
    tokenStore.set("access-1", "refresh-1");
    fetchMock.mockResolvedValue(response(authResult));

    await authApi.login("owner@example.com", "Password123!");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_URL}/auth/login`);
    expect(init).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    expect(init.headers).not.toHaveProperty("Authorization");
    expect(init.body).toBe(
      JSON.stringify({ email: "owner@example.com", password: "Password123!" }),
    );
  });

  it("returns undefined for a 204 response", async () => {
    fetchMock.mockResolvedValue(response(undefined, 204, "No Content"));

    await expect(
      apiFetch("/workspaces/workspace-1", { method: "DELETE" }),
    ).resolves.toBeUndefined();
  });

  it("throws an ApiError with the server message", async () => {
    fetchMock.mockResolvedValue(
      failedResponse({ message: "Workspace not found" }, 404),
    );

    const error = await apiFetch("/workspaces/missing").catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 404,
      message: "Workspace not found",
    });
  });

  it("joins validation message arrays", async () => {
    fetchMock.mockResolvedValue(
      failedResponse({ message: ["email must be an email", "invalid key"] }, 400),
    );

    await expect(apiFetch("/workspaces")).rejects.toThrow(
      "email must be an email, invalid key",
    );
  });

  it("falls back to the status text when the body is not JSON", async () => {
    const brokenResponse = failedResponse({}, 500, "Internal Server Error");
    (brokenResponse.json as jest.Mock).mockRejectedValue(new Error("no json"));

    fetchMock.mockResolvedValue(brokenResponse);

    await expect(apiFetch("/workspaces")).rejects.toThrow(
      "Internal Server Error",
    );
  });

  it("falls back to the status text when no message is present", async () => {
    fetchMock.mockResolvedValue(failedResponse({}, 400, "Bad Request"));

    await expect(apiFetch("/workspaces")).rejects.toThrow("Bad Request");
  });

  it("refreshes once on 401 and retries with the new token", async () => {
    tokenStore.set("access-1", "refresh-1");
    fetchMock
      .mockResolvedValueOnce(failedResponse({ message: "expired" }, 401))
      .mockResolvedValueOnce(response(authResult))
      .mockResolvedValueOnce(response({ ok: true }));

    await expect(apiFetch("/workspaces")).resolves.toEqual({ ok: true });

    expect(tokenStore.get()).toEqual({
      accessToken: "access-2",
      refreshToken: "refresh-2",
    });

    const [firstUrl, firstInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(firstUrl).toBe(`${API_URL}/workspaces`);
    expect(firstInit.headers).toMatchObject({ Authorization: "Bearer access-1" });

    const [refreshUrl, refreshInit] = fetchMock.mock.calls[1] as [
      string,
      RequestInit,
    ];
    expect(refreshUrl).toBe(`${API_URL}/auth/refresh`);
    expect(refreshInit).toMatchObject({ method: "POST" });
    expect(refreshInit.body).toBe(
      JSON.stringify({ refreshToken: "refresh-1" }),
    );

    const [, retryInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(retryInit.headers).toMatchObject({
      Authorization: "Bearer access-2",
    });
  });

  it("clears tokens when the refresh attempt fails", async () => {
    tokenStore.set("access-1", "refresh-1");
    fetchMock
      .mockResolvedValueOnce(failedResponse({ message: "expired" }, 401))
      .mockResolvedValueOnce(failedResponse({ message: "invalid" }, 401));

    const error = await apiFetch("/workspaces").catch((e) => e);

    expect(error).toMatchObject({ status: 401, message: "expired" });
    expect(tokenStore.get()).toEqual({
      accessToken: null,
      refreshToken: null,
    });
  });

  it("shares a single refresh across concurrent 401 responses", async () => {
    tokenStore.set("access-1", "refresh-1");
    fetchMock
      .mockResolvedValueOnce(failedResponse({ message: "expired" }, 401))
      .mockResolvedValueOnce(failedResponse({ message: "expired" }, 401))
      .mockResolvedValueOnce(response(authResult))
      .mockResolvedValueOnce(response({ first: true }))
      .mockResolvedValueOnce(response({ second: true }));

    await expect(
      Promise.all([apiFetch("/first"), apiFetch("/second")]),
    ).resolves.toEqual([{ first: true }, { second: true }]);

    const refreshCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith("/auth/refresh"),
    );
    expect(refreshCalls).toHaveLength(1);
  });

  it("does not attempt a refresh without a stored refresh token", async () => {
    tokenStore.set("access-1", "");
    fetchMock.mockResolvedValueOnce(failedResponse({ message: "expired" }, 401));

    const error = await apiFetch("/workspaces").catch((e) => e);

    expect(error).toMatchObject({ status: 401, message: "expired" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not refresh authentication endpoints", async () => {
    tokenStore.set("access-1", "refresh-1");
    fetchMock.mockResolvedValueOnce(
      failedResponse({ message: "Invalid credentials" }, 401),
    );

    const error = await authApi.login("owner@example.com", "wrong").catch(
      (e) => e,
    );

    expect(error).toMatchObject({ status: 401, message: "Invalid credentials" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(tokenStore.get()).toEqual({
      accessToken: null,
      refreshToken: null,
    });
  });
});

describe("API query builders", () => {
  it("serializes issue filters and pagination", async () => {
    fetchMock.mockResolvedValue(response({ items: [], total: 0 }));

    await issuesApi.list("workspace-1", "project-1", {
      status: "DONE",
      priority: "HIGH",
      type: "BUG",
      assigneeId: "user-1",
      q: "login",
      take: 20,
      skip: 40,
    });

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(
      `${API_URL}/workspaces/workspace-1/projects/project-1/issues?status=DONE&priority=HIGH&type=BUG&assigneeId=user-1&q=login&take=20&skip=40`,
    );
  });

  it("omits the query string when there are no filters", async () => {
    fetchMock.mockResolvedValue(response({ items: [], total: 0 }));

    await issuesApi.list("workspace-1", "project-1");

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(
      `${API_URL}/workspaces/workspace-1/projects/project-1/issues`,
    );
  });

  it("routes issue activity through the issue endpoint", async () => {
    fetchMock.mockResolvedValue(response({ items: [], total: 0 }));

    await activityApi.list("workspace-1", "project-1", {
      issueId: "issue-1",
      type: "COMMENT_CREATED",
      take: 2,
    });

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(
      `${API_URL}/workspaces/workspace-1/projects/project-1/issues/issue-1/activity?type=COMMENT_CREATED&take=2`,
    );
  });

  it("serializes notification filters including booleans", async () => {
    fetchMock.mockResolvedValue(response({ items: [], total: 0 }));

    await notificationsApi.list({ take: 5, unreadOnly: false });

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(`${API_URL}/notifications?take=5&unreadOnly=false`);
  });
});
