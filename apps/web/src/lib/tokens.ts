const ACCESS_KEY = "devflow.accessToken";
const REFRESH_KEY = "devflow.refreshToken";

export type TokenPair = {
  accessToken: string | null;
  refreshToken: string | null;
};

type Listener = (tokens: TokenPair) => void;

const listeners = new Set<Listener>();

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function emit(): void {
  const tokens = tokenStore.get();
  for (const listener of listeners) listener(tokens);
}

export const tokenStore = {
  get(): TokenPair {
    if (!isBrowser()) return { accessToken: null, refreshToken: null };
    return {
      accessToken: window.localStorage.getItem(ACCESS_KEY),
      refreshToken: window.localStorage.getItem(REFRESH_KEY),
    };
  },

  set(accessToken: string, refreshToken: string): void {
    if (!isBrowser()) return;
    window.localStorage.setItem(ACCESS_KEY, accessToken);
    window.localStorage.setItem(REFRESH_KEY, refreshToken);
    emit();
  },

  clear(): void {
    if (!isBrowser()) return;
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
    emit();
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
