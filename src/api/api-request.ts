import { getAccessToken, logout } from "@/auth/session";
import {
  AuthError,
  isRefreshRequest,
  refreshAccessToken,
} from "@/auth/refresh-token";

export type ApiRequest = {
  url: string;
  options?: RequestInit;
  hasRetried?: boolean;
};

function buildHeaders(options?: RequestInit): Headers {
  const headers = new Headers(options?.headers);
  const accessToken = getAccessToken();

  if (accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  if (!headers.has("Content-Type") && options?.body) {
    headers.set("Content-Type", "application/json");
  }

  return headers;
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}

async function executeRequest<T>(request: ApiRequest): Promise<T> {
  const response = await fetch(request.url, {
    ...request.options,
    headers: buildHeaders(request.options),
  });

  if (response.status !== 401) {
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return parseResponse<T>(response);
  }

  // Retry guard: không retry vô hạn
  if (request.hasRetried) {
    logout();
    throw new AuthError("Session expired after retry");
  }

  // Refresh endpoint trả 401 -> logout ngay, không kích hoạt refresh lần nữa
  if (isRefreshRequest(request.url)) {
    logout();
    throw new AuthError("Refresh token rejected");
  }

  await refreshAccessToken();

  return apiRequest<T>({
    ...request,
    hasRetried: true,
  });
}

export async function apiRequest<T>(request: ApiRequest): Promise<T> {
  return executeRequest<T>(request);
}
