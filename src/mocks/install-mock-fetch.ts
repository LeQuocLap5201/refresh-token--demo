import { mockFetch } from "@/mocks/mock-api";

const nativeFetch = window.fetch.bind(window);

export function installMockFetch(): void {
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    mockFetch(input, init)) as typeof window.fetch;
}

export function uninstallMockFetch(): void {
  window.fetch = nativeFetch;
}
