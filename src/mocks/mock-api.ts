import { REFRESH_URL } from "@/auth/refresh-token";
import { clearSession, setSession } from "@/auth/session";

type MockUser = {
  id: string;
  name: string;
  email: string;
};

type MockState = {
  accessToken: string;
  refreshToken: string;
  accessTokenVersion: number;
  refreshInFlight: boolean;
  refreshCallCount: number;
  shouldRefreshFail: boolean;
  refreshDelayMs: number;
};

const INITIAL_STATE: MockState = {
  accessToken: "access-v1",
  refreshToken: "refresh-v1",
  accessTokenVersion: 1,
  refreshInFlight: false,
  refreshCallCount: 0,
  shouldRefreshFail: false,
  refreshDelayMs: 800,
};

let state: MockState = { ...INITIAL_STATE };

const MOCK_USER: MockUser = {
  id: "u-001",
  name: "Demo User",
  email: "demo@example.com",
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function unauthorized(): Response {
  return json({ message: "Unauthorized" }, 401);
}

function isExpiredAccessToken(token: string | null): boolean {
  return token !== state.accessToken;
}

function parseAuthHeader(request: Request): string | null {
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) {
    return null;
  }

  return header.slice("Bearer ".length);
}

function resetState(): void {
  state = { ...INITIAL_STATE };
}

function getMetrics() {
  return {
    refreshCallCount: state.refreshCallCount,
    accessTokenVersion: state.accessTokenVersion,
    shouldRefreshFail: state.shouldRefreshFail,
  };
}

function setRefreshShouldFail(shouldFail: boolean): void {
  state.shouldRefreshFail = shouldFail;
}

function setRefreshDelay(delayMs: number): void {
  state.refreshDelayMs = delayMs;
}

async function handleRefresh(request: Request): Promise<Response> {
  if (state.refreshInFlight) {
    return json({ message: "Refresh already in flight" }, 409);
  }

  state.refreshInFlight = true;
  state.refreshCallCount += 1;

  try {
    await sleep(state.refreshDelayMs);

    const body = (await request.json()) as { refreshToken?: string };
    if (body.refreshToken !== state.refreshToken) {
      return unauthorized();
    }

    if (state.shouldRefreshFail) {
      return unauthorized();
    }

    state.accessTokenVersion += 1;
    state.accessToken = `access-v${state.accessTokenVersion}`;
    state.refreshToken = `refresh-v${state.accessTokenVersion}`;

    return json({
      accessToken: state.accessToken,
      refreshToken: state.refreshToken,
    });
  } finally {
    state.refreshInFlight = false;
  }
}

async function handleProtectedResource(request: Request): Promise<Response> {
  const token = parseAuthHeader(request);
  if (!token || isExpiredAccessToken(token)) {
    return unauthorized();
  }

  return json({
    message: "Protected data loaded",
    user: MOCK_USER,
    tokenVersion: state.accessTokenVersion,
    at: new Date().toISOString(),
  });
}

async function handleLogin(): Promise<Response> {
  state.accessTokenVersion = 1;
  state.accessToken = "access-v1";
  state.refreshToken = "refresh-v1";

  // Client nhận token đã hết hạn để demo luồng refresh.
  const expiredAccessToken = "access-expired";

  setSession({
    accessToken: expiredAccessToken,
    refreshToken: state.refreshToken,
  });

  return json({
    accessToken: expiredAccessToken,
    refreshToken: state.refreshToken,
    user: MOCK_USER,
  });
}

async function handleLogout(): Promise<Response> {
  clearSession();
  return json({ ok: true });
}

export async function mockFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const pathname = new URL(request.url).pathname;

  if (pathname === "/api/auth/login") {
    return handleLogin();
  }

  if (pathname === "/api/auth/logout") {
    return handleLogout();
  }

  if (pathname === REFRESH_URL) {
    return handleRefresh(request);
  }

  if (pathname.startsWith("/api/protected/")) {
    return handleProtectedResource(request);
  }

  return json({ message: "Not found" }, 404);
}

export const mockApi = {
  resetState,
  getMetrics,
  setRefreshShouldFail,
  setRefreshDelay,
};

export const PROTECTED_ENDPOINTS = [
  "/api/protected/profile",
  "/api/protected/orders",
  "/api/protected/notifications",
] as const;
