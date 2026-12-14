# uploadsApi — signed Cloudinary uploads

Source: `src/api/uploadsApi.ts`. Files are uploaded **directly to Cloudinary**;
the FESHIA API only issues short-lived signatures. The resulting
`secure_url` is what gets stored/sent in other payloads (chat attachments,
blog covers, CMS images, …).

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/uploads/signature` | bearer (any signed-in role) | Get a signed Cloudinary upload payload |

## POST /uploads/signature

Body: `{ folder?: UploadFolder, resourceType?: UploadResourceType }`

```ts
type UploadFolder = 'events' | 'blogs' | 'cms' | 'universities' | 'avatars' | 'documents' | 'general'
type UploadResourceType = 'image' | 'raw' | 'auto'
```

Response (`data`, `UploadSignatureResponse`):

```ts
{ uploadUrl: string, cloudName: string, apiKey: string, timestamp: number,
  signature: string, folder: string, resourceType: string,
  params: Record<string, string | number> }
```

`uploadUrl` is required — treat its absence as an initialization error.

## Uploading one file to Cloudinary

1. `POST /uploads/signature` with the desired `folder`/`resourceType`
   (request a **fresh signature per file** — the web does this in
   `uploadMediaFile`).
2. Build a `multipart/form-data` body:
   - If `params` is a non-empty object: append every entry as a string field,
     and append `api_key` from `apiKey` only if `params` has no `api_key`.
   - Else append `api_key`, `timestamp`, `signature`, and `folder` (if present).
   - Append the file as field `file` **last**.
3. `POST` the form to `uploadUrl` with a **plain HTTP client (no FESHIA
   `Authorization` header** — Cloudinary rejects it). Support upload progress
   callbacks and cancellation (`AbortSignal`).
4. Response (`UploadedMediaResult`):
   ```ts
   { secure_url: string, url: string, public_id: string, width?, height?,
     format?, resource_type: string, bytes: number, original_filename? }
   ```
   Use `secure_url` (fallback: `url`).

Mobile note: in React Native, build the form from `{ uri, name, type }` file
objects, and for folders like `documents` use `resourceType: 'auto'`
(PDFs/docs) — web chat attachments use `folder: 'documents', resourceType: 'auto'`.

## Mapping to payloads

Convert an upload result into an `ActivityAttachment` where needed:

```ts
{ url: result.secure_url, name: <local file name>,
  mimeType: <local file mime type>, size: result.bytes ?? <local file size> }
```

Blog/event/CMS media instead send URL strings: `coverImage`/`imageUrl` (single)
and `images: string[]`.

## Batch uploads

Web semantics (`uploadMediaFiles` / `useUploadMedia`) to mirror:

- All files upload **in parallel**, each with its own signature request.
- Per-file state: `{ id, fileName, status: 'pending'|'uploading'|'success'|'error', progress, result?, error? }`;
  aggregate progress is the mean of per-file progress.
- If **any** file fails, the batch throws the **first** error after all files
  settle (successes are not returned). Callers that need partial success
  should upload files individually (the chat composer does per-file
  `Promise.allSettled`).
- Cloudinary error bodies (`{ error: { message } }`) are surfaced verbatim
  when present, ahead of generic API error extraction.

## Folder/resource-type usage in the web app (for parity)

| Use case | folder | resourceType |
| --- | --- | --- |
| Chat/activity attachments | `documents` | `auto` |
| Blog covers/images | `blogs` | `image` |
| Event images | `events` | `image` |
| CMS section media | `cms` | `auto`/`image` |
| Avatars | `avatars` | `image` |
| University images | `universities` | `image` |
