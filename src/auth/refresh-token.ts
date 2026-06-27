import { getRefreshToken, logout, setSession } from "@/auth/session";

export const REFRESH_URL = "/api/auth/refresh";

export class AuthError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "AuthError";
  }
}

export class RefreshError extends Error {
  constructor(message = "Refresh token failed") {
    super(message);
    this.name = "RefreshError";
  }
}

/**
 * Shared Promise pattern: mọi request 401 cùng await một refresh duy nhất.
 * Race condition được xử lý bằng cách gán promise ngay lập tức trước khi await.
 */
let refreshPromise: Promise<void> | null = null;

async function performRefresh(): Promise<void> {
  const currentRefreshToken = getRefreshToken();
  if (!currentRefreshToken) {
    throw new RefreshError("Missing refresh token");
  }

  const response = await fetch(REFRESH_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refreshToken: currentRefreshToken }),
    credentials: "include",
  });

  if (!response.ok) {
    throw new RefreshError(`Refresh failed with status ${response.status}`);
  }

  const payload = (await response.json()) as {
    accessToken: string;
    refreshToken: string;
  };

  setSession({
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
  });
}

export async function refreshAccessToken(): Promise<void> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = performRefresh()
    .catch((error: unknown) => {
      logout();
      throw error instanceof RefreshError
        ? error
        : new RefreshError("Refresh failed");
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export function isRefreshRequest(url: string): boolean {
  try {
    const pathname = new URL(url, window.location.origin).pathname;
    return pathname === REFRESH_URL;
  } catch {
    return url.includes(REFRESH_URL);
  }
}

export function resetRefreshCoordinator(): void {
  refreshPromise = null;
}
