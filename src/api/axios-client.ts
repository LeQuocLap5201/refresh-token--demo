import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

import { getAccessToken, logout } from "@/auth/session";
import {
  AuthError,
  REFRESH_URL,
  isRefreshRequest,
  refreshAccessToken,
} from "@/auth/refresh-token";
import { fetchAdapter } from "@/api/fetch-adapter";

type RetriableConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

let axiosInstance: AxiosInstance | null = null;

function attachAuthHeader(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  const accessToken = getAccessToken();
  if (accessToken) {
    config.headers.set("Authorization", `Bearer ${accessToken}`);
  }
  return config;
}

function shouldHandle401(error: AxiosError<unknown>): error is AxiosError<unknown> & {
  config: RetriableConfig;
} {
  return Boolean(error.response?.status === 401 && error.config);
}

export function createAxiosClient(baseURL = ""): AxiosInstance {
  const client = axios.create({
    baseURL,
    withCredentials: true,
    adapter: fetchAdapter,
  });

  client.interceptors.request.use(attachAuthHeader);

  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError<unknown>) => {
      if (!shouldHandle401(error)) {
        return Promise.reject(error);
      }

      const originalRequest = error.config;
      const requestUrl = originalRequest.url ?? "";

      if (originalRequest._retry) {
        logout();
        return Promise.reject(new AuthError("Session expired after retry"));
      }

      if (isRefreshRequest(requestUrl) || requestUrl.endsWith(REFRESH_URL)) {
        logout();
        return Promise.reject(new AuthError("Refresh token rejected"));
      }

      try {
        await refreshAccessToken();
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }

      originalRequest._retry = true;
      originalRequest.headers.set("Authorization", `Bearer ${getAccessToken() ?? ""}`);

      return client(originalRequest);
    },
  );

  axiosInstance = client;
  return client;
}

export function getAxiosClient(): AxiosInstance {
  if (!axiosInstance) {
    return createAxiosClient();
  }

  return axiosInstance;
}

export function resetAxiosClient(): void {
  axiosInstance = null;
}
