# authApi — authentication & invitations

Source: `src/api/authApi.ts`. All paths relative to the API base (see [client.md](./client.md)).

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/auth/login` | none | Email/password login |
| GET | `/auth/me` | bearer | Current user |
| POST | `/auth/logout` | bearer | Sign out (best-effort server call, always clears local session) |
| POST | `/auth/forgot-password` | none | Request password-reset email |
| POST | `/auth/reset-password` | none | Reset password with token |
| POST | `/auth/verify-email` | none | Verify email with token |
| POST | `/auth/change-password` | bearer | Change own password |
| GET | `/auth/invitations/validate?token=` | none | Validate an invitation token (registration link) |
| POST | `/auth/register-invited` | none | Register via invitation token (atomically links the enquiry) |
| POST | `/auth/refresh` | refresh token in body | Refresh access token (interceptor-only, see [client.md](./client.md)) |
| PATCH | `/auth/profile` | bearer | Update account profile — documented in [notificationsApi.md](./notificationsApi.md) |

## POST /auth/login

Body: `{ email: string, password: string }`

Response (`data`): `{ accessToken: string, refreshToken?: string, user: User }`
(see [types.md](./types.md) for `User`). Store both tokens, cache `user`,
route by `user.role` (table in [README.md](./README.md)).

Errors: web shows the server message with fallback `"Invalid email or password"`.

```ts
// mobile pseudo-request
POST /auth/login  { email, password }
// → 200/201 { success, data: { accessToken, refreshToken, user } }
```

## GET /auth/me

Response (`data`): `User`. Web caches it (60s stale time, no retry) and persists
it to storage. On `401/403` the web clears the whole auth storage before
throwing — mobile should do the same (session expired → back to login).

## POST /auth/logout

No body. Called only if a token exists. **Always** clear local tokens/user
afterwards, even if the request fails; also drop notification caches
(mobile: clear notifications queries/state).

## POST /auth/forgot-password

Body: `{ email: string }`. Response: envelope `data` is opaque (message only).
Fallback error text: `"Unable to process password reset"`.

## POST /auth/reset-password

Body: `{ token: string, newPassword: string }`.
Response (`data`): `{ message?: string }`.

## POST /auth/verify-email

Body: `{ token: string }`.
Response (`data`): `{ message?: string, user?: User }` (`VerifyEmailResult`).

## POST /auth/change-password

Auth required. Body: `{ currentPassword: string, newPassword: string }`.
Response (`data`): `{ message?: string, user?: User }`.
Web behaviour to mirror: if `user` is returned use it, otherwise patch the
cached user with `mustChangePassword: false`; persist + refetch `/auth/me`.

## GET /auth/invitations/validate?token={token}

No auth. Response (`data`) is a discriminated union:

```ts
{ valid: true,
  enquiry: { id, referenceNumber, fullName, email, universityName: string | null, destinationCountry },
  hasExistingAccount?: boolean }
| { valid: false, reason: string }
```

Important: the web converts **any 4xx** error response into
`{ valid: false, reason: <server message> }` (default
`"Invitation token is invalid or expired."`) instead of throwing; only 5xx/network
errors throw. Mirror this so an expired link shows an inline reason, not a crash.

## POST /auth/register-invited

Body sent to the API (note the rename): `{ token: string, name: string, phone: string, password: string }`
— the web form collects `fullName` and maps it to `name`; `email` is **not** sent
(it comes from the invitation/enquiry server-side).

Response (`data`): same shape as login — `{ accessToken, refreshToken?, user }`.
Store tokens, cache `user`, route by role. Registering atomically links the
new account to the original enquiry; existing accounts should be linked via
verified login instead of creating duplicates (handle `hasExistingAccount`
from validate above).

## Role → home route

```ts
REGISTERED_STUDENT → /student   CUSTOMER_REP → /crm        APPLICATION_ADMIN → /applications
ARTICLE_ADMIN      → /cms       SUPER_ADMIN  → /admin
```

## Implementation notes

- Tokens: after login/register, persist tokens **before** calling any
  authenticated endpoint.
- `mustChangePassword` on the user may require forcing a password-change
  screen after login (web clears it via change-password/profile flows).
