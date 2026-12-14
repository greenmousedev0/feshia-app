# notificationsApi — notifications & account profile

Source: `src/api/notificationsApi.ts`. Auth required (bearer) for all endpoints.
There is no role query parameter — the server scopes notifications to the
signed-in user; the web's `role` arguments only key its local cache.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/notifications?page&limit&search` | Paginated notifications (+ unread count in meta) |
| PATCH | `/notifications/{id}/read` | Mark one notification read |
| PATCH | `/notifications/read-all` | Mark all read |
| PATCH | `/auth/profile` | Update own account profile (name/phone/password) |

## GET /notifications

Query: `page` (default 1), `limit` (default 20), `search` (trimmed, omitted when empty).

Response: envelope `data` is a **bare array** of raw notifications; pagination
and `unreadCount` live in the top-level `meta` sibling:
`{ total, page, limit, totalPages, unreadCount }`.
Missing meta fields fall back client-side (`total → items.length`,
`totalPages → ceil(total/limit)`, `unreadCount → unread items in page`).

Raw item fields (all optional in practice — normalize before use):

```ts
{ id?, recipientRole? | role?, type?, title?, message? | body?,
  referenceId? | entityId?, isRead?, readAt?, createdAt? }
```

Normalization to `NotificationItem` (see [types.md](./types.md)):

- `recipientRole ← recipientRole ?? role ?? <current user's role> ?? 'ALL'`
- `message ← message ?? body ?? ''`
- `referenceId ← referenceId ?? entityId`
- `isRead ← isRead if boolean, else Boolean(readAt)`
- `type` defaults `'NOTIFICATION'`, `title` defaults `'Notification'`,
  `createdAt` defaults to now, `id` is generated if absent.

## PATCH /notifications/{id}/read

No body. Response `data` is opaque. Afterwards refetch the notifications
list for the user's role (web invalidates `['notifications', role]` and `['notifications']`).

## PATCH /notifications/read-all

No body. Response (`data`): `{ markedCount?: number }`. Same invalidation as above.

## PATCH /auth/profile

Body (only defined fields are sent):

```ts
{ name?: string, phone?: string, currentPassword?: string, newPassword?: string }
```

- `name`/`phone` included when not `undefined` (empty string is sent).
- Password fields included only when non-empty — use this endpoint for a
  combined profile + optional password change.
- Response (`data`): the full updated `User`; persist it, replace the cached
  current user, and invalidate admin users/audit-logs on web (mobile: refetch
  profile screens).

## Implementation notes

- Unread badge counts must come from `meta.unreadCount`, not from counting the
  loaded page (fallback counting is only for when meta is absent).
- `referenceId` identifies the related entity (enquiry/appointment/blog…);
  use it for tap-through navigation when present.
