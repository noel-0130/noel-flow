import { tokenStore } from "./tokens";

const ACCESS_KEY = "devflow.accessToken";
const REFRESH_KEY = "devflow.refreshToken";

beforeEach(() => {
  window.localStorage.clear();
});

describe("tokenStore", () => {
  it("returns nulls when nothing is stored", () => {
    expect(tokenStore.get()).toEqual({
      accessToken: null,
      refreshToken: null,
    });
  });

  it("persists and reads a token pair", () => {
    tokenStore.set("access-token", "refresh-token");

    expect(window.localStorage.getItem(ACCESS_KEY)).toBe("access-token");
    expect(window.localStorage.getItem(REFRESH_KEY)).toBe("refresh-token");
    expect(tokenStore.get()).toEqual({
      accessToken: "access-token",
      refreshToken: "refresh-token",
    });
  });

  it("notifies subscribers when tokens change and when they are cleared", () => {
    const listener = jest.fn();
    const unsubscribe = tokenStore.subscribe(listener);

    tokenStore.set("access-token", "refresh-token");
    tokenStore.clear();

    expect(listener).toHaveBeenNthCalledWith(1, {
      accessToken: "access-token",
      refreshToken: "refresh-token",
    });
    expect(listener).toHaveBeenNthCalledWith(2, {
      accessToken: null,
      refreshToken: null,
    });

    unsubscribe();
  });

  it("stops notifying after unsubscribe", () => {
    const listener = jest.fn();
    const unsubscribe = tokenStore.subscribe(listener);

    unsubscribe();
    tokenStore.set("access-token", "refresh-token");

    expect(listener).not.toHaveBeenCalled();
  });

  it("clears only DevFlow keys", () => {
    window.localStorage.setItem("unrelated", "value");
    tokenStore.set("access-token", "refresh-token");

    tokenStore.clear();

    expect(window.localStorage.getItem("unrelated")).toBe("value");
    expect(window.localStorage.getItem(ACCESS_KEY)).toBeNull();
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull();
  });
});
