const ACCESS_TOKEN_KEY = "rtd_access_token";
const REFRESH_TOKEN_KEY = "rtd_refresh_token";

export type SessionTokens = {
  accessToken: string;
  refreshToken: string;
};

type SessionListener = (isAuthenticated: boolean) => void;

let accessToken: string | null = null;
let refreshToken: string | null = null;
const listeners = new Set<SessionListener>();

function readStoredTokens(): SessionTokens | null {
  const storedAccess = sessionStorage.getItem(ACCESS_TOKEN_KEY);
  const storedRefresh = sessionStorage.getItem(REFRESH_TOKEN_KEY);

  if (!storedAccess || !storedRefresh) {
    return null;
  }

  return {
    accessToken: storedAccess,
    refreshToken: storedRefresh,
  };
}

function persistTokens(tokens: SessionTokens): void {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

function notifyListeners(): void {
  const isAuthenticated = Boolean(accessToken && refreshToken);
  listeners.forEach((listener) => listener(isAuthenticated));
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function getRefreshToken(): string | null {
  return refreshToken;
}

export function isAuthenticated(): boolean {
  return Boolean(accessToken && refreshToken);
}

export function setSession(tokens: SessionTokens): void {
  accessToken = tokens.accessToken;
  refreshToken = tokens.refreshToken;
  persistTokens(tokens);
  notifyListeners();
}

export function clearSession(): void {
  accessToken = null;
  refreshToken = null;
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  notifyListeners();
}

export function restoreSession(): boolean {
  const tokens = readStoredTokens();
  if (!tokens) {
    accessToken = null;
    refreshToken = null;
    return false;
  }

  accessToken = tokens.accessToken;
  refreshToken = tokens.refreshToken;
  return true;
}

export function subscribeSession(listener: SessionListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function logout(): void {
  clearSession();
}
