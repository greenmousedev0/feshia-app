# client — HTTP client, auth tokens, envelope, errors

Source: `src/api/client.ts` (web, axios). Mobile should implement an
equivalent client (axios/fetch with interceptors) with the same semantics.

## Base URL

```ts
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://feshia-api.onrender.com/api/v1'
```

- Timeout: 20s. Default header: `Content-Type: application/json`.
- All endpoint paths in the other docs are relative to this base URL.

## Token storage

Web uses `localStorage`; mobile must use secure storage (Keychain/Keystore).

| Key (web) | Contents |
| --- | --- |
| `feshia_access_token` | Access token (JWT) |
| `feshia_refresh_token` | Refresh token |
| `feshia_current_user` | Serialised current `User` object |

Helpers: `getAccessToken()`, `getRefreshToken()`, `setAuthTokens(access, refresh?)`,
`clearAuthStorage()` (also fires a `feshia:auth-cleared` event on web —
mobile should emit an equivalent "session cleared" signal to reset navigation/state).

## Request interceptor

If an access token exists and the request has no `Authorization` header yet,
add `Authorization: Bearer <token>`. Never send the FESHIA bearer token to
third parties (e.g. Cloudinary upload URLs use a separate plain HTTP client —
see [uploadsApi.md](./uploadsApi.md)).

## Response interceptor — single-flight refresh

1. On a `401` response (excluding auth endpoints `/auth/login`,
   `/auth/refresh`, `/auth/register-invited`, and already-retried requests):
2. `POST {base}/auth/refresh` with JSON body `{ "refreshToken": "<token>" }`
   (sent without the normal auth interceptors).
3. Expected response payload (envelope-unwrapped):
   `{ accessToken: string, refreshToken?: string, user?: User }`.
4. If tokens are missing/refresh fails: clear stored auth and surface the error.
5. Concurrent `401`s wait for the single in-flight refresh, then retry the
   original request once with the new token.

Mobile equivalent: a mutex/queue around refresh; retry each queued request once.

## Envelope helpers

```ts
unwrapEnvelope<T>(payload): T
// returns payload.data when payload is an object with a defined `data` field,
// otherwise returns the payload unchanged.
```

```ts
extractPaginationMeta(payload, fallbackPage, fallbackLimit, fallbackItemCount)
  : { total, page, limit, totalPages }
```

- Reads `payload.meta` (top-level sibling of `data` in paginated responses).
- Falls back per-field: `total → item count`, `page/limit → requested values`,
  `totalPages → ceil(total / limit)` (minimum 1).
- **Mobile must do the same** — some endpoints omit partial meta fields.

## Error message extraction (`extract_message(error, fallback)`)

Priority: string body → `data.message` (string, or string[] joined with
`", "`) → `data.data.message` → `data.error` (string) → `data.details` →
axios/network message → `fallback`.

Also exported: `extractApiError(err, fallback)` (alias) and
`isNetworkOrServerUnavailable(err)` — true when there is no response or the
status is `≥500` or `404` (used to decide retry/offline UI).

## Endpoint index

This file defines no endpoints of its own except the refresh call above
(`POST /auth/refresh`, used only by the interceptor).
