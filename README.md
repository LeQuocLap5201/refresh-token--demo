# Refresh Token Demo

Repo demo cho bài test xử lý **401 + refresh token** với React, Vite, ShadcnUI và Axios.

## Chạy project

```bash
cd refresh-token-demo
pnpm install
pnpm dev
```

## Yêu cầu bài test

| # | Yêu cầu | File |
|---|---------|------|
| 1 | Nhiều API nhận 401 | `src/mocks/mock-api.ts` |
| 2 | Chỉ 1 request refresh chạy | `src/auth/refresh-token.ts` |
| 3 | Request khác chờ refresh | Shared Promise trong `refreshAccessToken()` |
| 4 | Refresh thành công → retry request cũ | `src/api/api-request.ts`, `src/api/axios-client.ts` |
| 5 | Refresh thất bại → logout | `refreshAccessToken()` + interceptors |
| 6 | Không retry vô hạn | `hasRetried` / `_retry` guard |
| 7 | Refresh endpoint không tự refresh lại | `isRefreshRequest()` check |

## Core API (theo đề bài)

```ts
type ApiRequest = {
  url: string;
  options?: RequestInit;
  hasRetried?: boolean;
};

async function apiRequest<T>(request: ApiRequest): Promise<T>
```

Implementation: `src/api/api-request.ts`

## Điểm cộng

- **Shared Promise**: `refreshPromise` trong `src/auth/refresh-token.ts`
- **Race condition**: gán promise trước khi await, mọi caller await cùng promise
- **Retry guard**: `hasRetried` (fetch) và `_retry` (axios)
- **Clear session đúng lúc**: logout khi refresh fail hoặc retry vẫn 401
- **An toàn token**: không log token; chỉ lưu trong `sessionStorage` cho demo

## Demo UI

1. **Login** — nhận access token đã hết hạn (mock)
2. **3 request fetch/axios song song** — quan sát `refreshCallCount = 1`
3. **Giả lập refresh fail** — session bị xóa, badge chuyển Logged out

## Cấu trúc

```
src/
  api/
    api-request.ts      # fetch wrapper theo interface đề bài
    axios-client.ts     # axios interceptors dùng chung refresh coordinator
    fetch-adapter.ts    # axios → fetch (dùng mock)
  auth/
    refresh-token.ts    # shared Promise refresh
    session.ts          # quản lý session, không log token
  mocks/
    mock-api.ts         # mock backend
  App.tsx               # UI demo Shadcn
```
