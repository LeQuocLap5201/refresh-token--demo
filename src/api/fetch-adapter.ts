import {
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

function resolveUrl(baseURL: string | undefined, url: string): string {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  if (!baseURL) {
    return url;
  }

  return `${baseURL.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
}

export const fetchAdapter: AxiosAdapter = async (
  config: InternalAxiosRequestConfig,
): Promise<AxiosResponse> => {
  const method = (config.method ?? "get").toUpperCase();
  const url = resolveUrl(config.baseURL, config.url ?? "");
  const headers = AxiosHeaders.from(config.headers).toJSON() as Record<
    string,
    string
  >;

  const response = await fetch(url, {
    method,
    headers,
    body:
      config.data === undefined || config.data === null
        ? undefined
        : typeof config.data === "string"
          ? config.data
          : JSON.stringify(config.data),
    credentials: config.withCredentials ? "include" : "same-origin",
    signal: config.signal as AbortSignal | undefined,
  });

  const responseText = await response.text();
  let data: unknown = responseText;

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = responseText;
    }
  }

  const responseHeaders = AxiosHeaders.from(
    Object.fromEntries(response.headers.entries()),
  );

  return {
    data,
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
    config,
    request: null,
  };
};
