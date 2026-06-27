import { useEffect, useState } from "react";

import { getAxiosClient } from "@/api/axios-client";
import { apiRequest } from "@/api/api-request";
import { logout, restoreSession, subscribeSession } from "@/auth/session";
import { resetRefreshCoordinator } from "@/auth/refresh-token";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { installMockFetch } from "@/mocks/install-mock-fetch";
import { mockApi, PROTECTED_ENDPOINTS } from "@/mocks/mock-api";

type RequestResult = {
  id: string;
  source: "fetch" | "axios";
  url: string;
  status: "success" | "error";
  detail: string;
};

type DemoMetrics = ReturnType<typeof mockApi.getMetrics>;

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown error";
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(() => restoreSession());
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<RequestResult[]>([]);
  const [metrics, setMetrics] = useState<DemoMetrics>(() => mockApi.getMetrics());

  useEffect(() => {
    installMockFetch();
    return subscribeSession(setAuthenticated);
  }, []);

  async function handleLogin() {
    setBusy(true);
    try {
      await apiRequest<{ user: { name: string } }>({
        url: "/api/auth/login",
        options: { method: "POST" },
      });
      setMetrics(mockApi.getMetrics());
    } catch (error) {
      setResults((current) => [
        {
          id: crypto.randomUUID(),
          source: "fetch",
          url: "/api/auth/login",
          status: "error",
          detail: formatError(error),
        },
        ...current,
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    logout();
    resetRefreshCoordinator();
    setResults([]);
    setMetrics(mockApi.getMetrics());
  }

  async function runConcurrentFetchRequests() {
    setBusy(true);
    setResults([]);

    try {
      const responses = await Promise.all(
        PROTECTED_ENDPOINTS.map((url) =>
          apiRequest<{ message: string; tokenVersion: number }>({ url }).then(
            (data) => ({
              id: crypto.randomUUID(),
              source: "fetch" as const,
              url,
              status: "success" as const,
              detail: `${data.message} (token v${data.tokenVersion})`,
            }),
            (error: unknown) => ({
              id: crypto.randomUUID(),
              source: "fetch" as const,
              url,
              status: "error" as const,
              detail: formatError(error),
            }),
          ),
        ),
      );

      setResults(responses);
      setMetrics(mockApi.getMetrics());
    } finally {
      setBusy(false);
    }
  }

  async function runConcurrentAxiosRequests() {
    setBusy(true);
    setResults([]);

    const client = getAxiosClient();

    try {
      const responses = await Promise.all(
        PROTECTED_ENDPOINTS.map((url) =>
          client
            .get<{ message: string; tokenVersion: number }>(url)
            .then((response) => ({
              id: crypto.randomUUID(),
              source: "axios" as const,
              url,
              status: "success" as const,
              detail: `${response.data.message} (token v${response.data.tokenVersion})`,
            }))
            .catch((error: unknown) => ({
              id: crypto.randomUUID(),
              source: "axios" as const,
              url,
              status: "error" as const,
              detail: formatError(error),
            })),
        ),
      );

      setResults(responses);
      setMetrics(mockApi.getMetrics());
    } finally {
      setBusy(false);
    }
  }

  function handleResetMock() {
    mockApi.resetState();
    logout();
    resetRefreshCoordinator();
    setResults([]);
    setMetrics(mockApi.getMetrics());
  }

  function toggleRefreshFailure() {
    const next = !metrics.shouldRefreshFail;
    mockApi.setRefreshShouldFail(next);
    setMetrics(mockApi.getMetrics());
  }

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-5xl flex-col gap-6 p-6">
      <header className="space-y-2 text-left">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">
            Refresh Token Demo
          </h1>
          <Badge variant={authenticated ? "default" : "secondary"}>
            {authenticated ? "Authenticated" : "Logged out"}
          </Badge>
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Demo xử lý nhiều request 401 với một refresh token duy nhất, queue
          bằng shared Promise, retry guard, và logout khi refresh thất bại.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Điều khiển</CardTitle>
            <CardDescription>
              Mock API mô phỏng access token hết hạn và endpoint refresh.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button disabled={busy || authenticated} onClick={handleLogin}>
              Login
            </Button>
            <Button
              variant="outline"
              disabled={busy || !authenticated}
              onClick={handleLogout}
            >
              Logout
            </Button>
            <Button
              variant="secondary"
              disabled={busy || !authenticated}
              onClick={runConcurrentFetchRequests}
            >
              3 request fetch song song
            </Button>
            <Button
              variant="secondary"
              disabled={busy || !authenticated}
              onClick={runConcurrentAxiosRequests}
            >
              3 request axios song song
            </Button>
            <Button variant="outline" disabled={busy} onClick={handleResetMock}>
              Reset mock
            </Button>
            <Button variant="destructive" disabled={busy} onClick={toggleRefreshFailure}>
              {metrics.shouldRefreshFail
                ? "Bật refresh thành công"
                : "Giả lập refresh fail"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Metrics</CardTitle>
            <CardDescription>
              Kiểm tra chỉ có 1 refresh khi nhiều request 401 cùng lúc.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-left text-sm">
            <p>
              Số lần gọi refresh:{" "}
              <strong>{metrics.refreshCallCount}</strong>
            </p>
            <p>
              Access token version:{" "}
              <strong>v{metrics.accessTokenVersion}</strong>
            </p>
            <p>
              Refresh fail mode:{" "}
              <strong>{metrics.shouldRefreshFail ? "ON" : "OFF"}</strong>
            </p>
          </CardContent>
        </Card>
      </div>

      <Alert>
        <AlertTitle>Các quy tắc đã implement</AlertTitle>
        <AlertDescription className="space-y-1 text-left">
          <p>1. Nhiều API 401 → chỉ 1 refresh chạy (shared Promise).</p>
          <p>2. Request khác chờ refresh xong rồi retry tối đa 1 lần.</p>
          <p>3. Refresh fail hoặc refresh endpoint 401 → logout ngay.</p>
          <p>4. Không log token; chỉ lưu trong sessionStorage cho demo.</p>
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Kết quả request</CardTitle>
          <CardDescription>
            Chạy 3 request song song sau login để quan sát refreshCallCount = 1.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-left">
          {results.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Chưa có kết quả. Hãy login rồi bấm một trong hai nút request song song.
            </p>
          ) : (
            results.map((result) => (
              <div
                key={result.id}
                className="rounded-lg border p-3 text-sm"
              >
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{result.source}</Badge>
                  <Badge
                    variant={
                      result.status === "success" ? "default" : "destructive"
                    }
                  >
                    {result.status}
                  </Badge>
                  <code>{result.url}</code>
                </div>
                <p>{result.detail}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
