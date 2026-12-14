import AsyncStorage from '@react-native-async-storage/async-storage'
import type { PaginationMeta, User } from './types'

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://feshia-api.onrender.com/api/v1'

export const USE_MOCK_DB =
  (process.env.EXPO_PUBLIC_USE_MOCK_DB ?? 'false') !== 'false'

export const REQUEST_TIMEOUT_MS = 20_000

export const ACCESS_TOKEN_KEY = 'feshia_access_token'
export const REFRESH_TOKEN_KEY = 'feshia_refresh_token'
export const CURRENT_USER_KEY = 'feshia_current_user'

const REFRESH_EXCLUDED_PATHS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/register-invited',
]

export const delay = (ms = 160) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

// ---------------------------------------------------------------------------
// Token & Auth Storage (in-memory cache backed by AsyncStorage)
// ---------------------------------------------------------------------------

let cachedAccessToken: string | null | undefined = undefined
let cachedRefreshToken: string | null | undefined = undefined

const unauthorizedCallbacks = new Set<() => void>()

export function registerUnauthorizedCallback(callback: () => void): () => void {
  unauthorizedCallbacks.add(callback)
  return () => {
    unauthorizedCallbacks.delete(callback)
  }
}

export const onAuthCleared = registerUnauthorizedCallback

function notifyUnauthorized(): void {
  for (const cb of unauthorizedCallbacks) {
    try {
      cb()
    } catch {
      // Ignore listener errors during session reset
    }
  }
}

export async function getAccessToken(): Promise<string | null> {
  if (cachedAccessToken !== undefined) {
    return cachedAccessToken
  }
  const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY)
  cachedAccessToken = token
  return token
}

export async function getRefreshToken(): Promise<string | null> {
  if (cachedRefreshToken !== undefined) {
    return cachedRefreshToken
  }
  const token = await AsyncStorage.getItem(REFRESH_TOKEN_KEY)
  cachedRefreshToken = token
  return token
}

export async function setAuthTokens(
  accessToken: string,
  refreshToken?: string | null,
): Promise<void> {
  cachedAccessToken = accessToken
  const writes: [string, string][] = [[ACCESS_TOKEN_KEY, accessToken]]
  if (refreshToken !== undefined && refreshToken !== null) {
    cachedRefreshToken = refreshToken
    writes.push([REFRESH_TOKEN_KEY, refreshToken])
  }
  await AsyncStorage.multiSet(writes)
}

export async function clearAuthStorage(): Promise<void> {
  cachedAccessToken = null
  cachedRefreshToken = null
  await AsyncStorage.multiRemove([
    ACCESS_TOKEN_KEY,
    REFRESH_TOKEN_KEY,
    CURRENT_USER_KEY,
  ])
  notifyUnauthorized()
}

// ---------------------------------------------------------------------------
// Envelope, Pagination & Error Helpers
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  status?: number
  data?: unknown
  isNetworkError: boolean

  constructor(
    message: string,
    status?: number,
    data?: unknown,
    isNetworkError = false,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
    this.isNetworkError = isNetworkError
  }
}

export function unwrapEnvelope<T>(payload: unknown): T {
  if (
    payload !== null &&
    typeof payload === 'object' &&
    'data' in payload &&
    (payload as { data?: unknown }).data !== undefined
  ) {
    return (payload as { data: T }).data
  }
  return payload as T
}

function toFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

export function extractPaginationMeta(
  payload: unknown,
  fallbackPage = 1,
  fallbackLimit = 20,
  fallbackItemCount = 0,
): PaginationMeta {
  const rawMeta =
    payload !== null &&
    typeof payload === 'object' &&
    'meta' in payload &&
    (payload as { meta?: unknown }).meta !== null &&
    typeof (payload as { meta?: unknown }).meta === 'object'
      ? ((payload as { meta: Record<string, unknown> }).meta ?? {})
      : {}

  const totalRaw = toFiniteNumber(rawMeta.total)
  const pageRaw = toFiniteNumber(rawMeta.page)
  const limitRaw = toFiniteNumber(rawMeta.limit)
  const totalPagesRaw = toFiniteNumber(rawMeta.totalPages)

  const total = totalRaw !== undefined && totalRaw >= 0 ? totalRaw : fallbackItemCount
  const page = pageRaw !== undefined && pageRaw > 0 ? pageRaw : fallbackPage
  const limit = limitRaw !== undefined && limitRaw > 0 ? limitRaw : fallbackLimit
  const totalPages =
    totalPagesRaw !== undefined && totalPagesRaw > 0
      ? totalPagesRaw
      : Math.max(1, Math.ceil(total / Math.max(1, limit)))

  return { total, page, limit, totalPages }
}

function formatMessageValue(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : null
  }
  if (Array.isArray(value)) {
    const parts = value
      .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
      .filter((item) => item.length > 0)
    return parts.length > 0 ? parts.join(', ') : null
  }
  return null
}

export function extract_message(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (typeof error === 'string') {
    const trimmed = error.trim()
    return trimmed.length > 0 ? trimmed : fallback
  }

  if (error !== null && typeof error === 'object') {
    const errObj = error as {
      data?: unknown
      response?: { data?: unknown }
      message?: unknown
    }
    const body = errObj.data ?? errObj.response?.data

    if (typeof body === 'string') {
      const trimmed = body.trim()
      if (trimmed.length > 0) return trimmed
    }

    if (body !== null && typeof body === 'object') {
      const record = body as Record<string, unknown>
      const directMessage = formatMessageValue(record.message)
      if (directMessage) return directMessage

      if (record.data !== null && typeof record.data === 'object') {
        const nestedMessage = formatMessageValue(
          (record.data as Record<string, unknown>).message,
        )
        if (nestedMessage) return nestedMessage
      }

      if (typeof record.error === 'string' && record.error.trim().length > 0) {
        return record.error.trim()
      }

      const detailsMessage = formatMessageValue(record.details)
      if (detailsMessage) return detailsMessage
    }

    if (typeof errObj.message === 'string' && errObj.message.trim().length > 0) {
      return errObj.message.trim()
    }
  }

  return fallback
}

export const extractApiError = extract_message

export function isNetworkOrServerUnavailable(error: unknown): boolean {
  if (error instanceof ApiError) {
    return (
      error.isNetworkError ||
      error.status === undefined ||
      error.status === 404 ||
      error.status >= 500
    )
  }

  if (error instanceof TypeError) {
    return true
  }

  if (error !== null && typeof error === 'object') {
    const errObj = error as {
      name?: unknown
      status?: unknown
      response?: { status?: unknown }
      isNetworkError?: unknown
    }
    if (errObj.name === 'AbortError' || errObj.isNetworkError === true) {
      return true
    }
    const status =
      toFiniteNumber(errObj.status) ?? toFiniteNumber(errObj.response?.status)
    if (status !== undefined) {
      return status === 404 || status >= 500
    }
    if ('response' in errObj && errObj.response === undefined) {
      return true
    }
  }

  return false
}

// ---------------------------------------------------------------------------
// HTTP Request & Single-Flight Refresh
// ---------------------------------------------------------------------------

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: BodyInit | Record<string, unknown> | unknown[] | null
  token?: string
  params?: Record<string, string | number | boolean | undefined | null>
  timeoutMs?: number
  skipAuth?: boolean
  rawResponse?: boolean
  _retry?: boolean
}

interface RefreshResponse {
  accessToken: string
  refreshToken?: string
  user?: User
}

let refreshInFlight: Promise<string> | null = null

function isRefreshExcluded(path: string): boolean {
  const cleanPath = path.split('?')[0] ?? path
  return REFRESH_EXCLUDED_PATHS.some(
    (excluded) => cleanPath === excluded || cleanPath.endsWith(excluded),
  )
}

function buildUrl(
  path: string,
  params?: Record<string, string | number | boolean | undefined | null>,
): string {
  const isAbsolute = /^https?:\/\//i.test(path)
  const normalizedPath = isAbsolute
    ? path
    : `${API_BASE_URL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`

  if (!params) return normalizedPath

  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      search.append(key, String(value))
    }
  }
  const qs = search.toString()
  if (!qs) return normalizedPath
  return normalizedPath.includes('?')
    ? `${normalizedPath}&${qs}`
    : `${normalizedPath}?${qs}`
}

function normalizeHeaders(
  headersInit?: HeadersInit,
): Record<string, string> {
  const result: Record<string, string> = {}
  if (!headersInit) return result

  if (headersInit instanceof Headers) {
    headersInit.forEach((value, key) => {
      result[key] = value
    })
  } else if (Array.isArray(headersInit)) {
    for (const [key, value] of headersInit) {
      result[key] = value
    }
  } else {
    Object.assign(result, headersInit)
  }
  return result
}

function hasHeader(headers: Record<string, string>, name: string): boolean {
  const lower = name.toLowerCase()
  return Object.keys(headers).some((k) => k.toLowerCase() === lower)
}

function setHeader(
  headers: Record<string, string>,
  name: string,
  value: string,
): void {
  const lower = name.toLowerCase()
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === lower) {
      delete headers[key]
    }
  }
  headers[name] = value
}

function isBodyInitLike(body: unknown): body is BodyInit {
  if (typeof body === 'string') return true
  if (typeof FormData !== 'undefined' && body instanceof FormData) return true
  if (typeof Blob !== 'undefined' && body instanceof Blob) return true
  if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) return true
  if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) return true
  if (ArrayBuffer.isView(body)) return true
  return false
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController()
  const externalSignal = init.signal

  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort()
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    })
  } catch (err) {
    const isAbort =
      err instanceof Error && err.name === 'AbortError'
    throw new ApiError(
      isAbort
        ? 'Request timed out. Please check your connection and try again.'
        : extract_message(err, 'Network error. Please check your connection.'),
      undefined,
      undefined,
      true,
    )
  } finally {
    clearTimeout(timer)
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }
}

async function performSingleFlightRefresh(): Promise<string> {
  if (refreshInFlight) {
    return refreshInFlight
  }

  refreshInFlight = (async () => {
    const refreshToken = await getRefreshToken()
    if (!refreshToken) {
      await clearAuthStorage()
      throw new ApiError('Session expired. Please sign in again.', 401)
    }

    const res = await fetchWithTimeout(
      buildUrl('/auth/refresh'),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      },
      REQUEST_TIMEOUT_MS,
    )

    const rawText = await res.text()
    let parsed: unknown = null
    if (rawText) {
      try {
        parsed = JSON.parse(rawText)
      } catch {
        parsed = rawText
      }
    }

    if (!res.ok) {
      await clearAuthStorage()
      throw new ApiError(
        extract_message(
          { status: res.status, data: parsed },
          'Session expired. Please sign in again.',
        ),
        res.status,
        parsed,
      )
    }

    const payload = unwrapEnvelope<RefreshResponse>(parsed)
    if (!payload?.accessToken) {
      await clearAuthStorage()
      throw new ApiError('Invalid refresh response from server.', 401, parsed)
    }

    await setAuthTokens(payload.accessToken, payload.refreshToken)
    return payload.accessToken
  })().finally(() => {
    refreshInFlight = null
  })

  return refreshInFlight
}

async function executeAuthorizedFetch(
  path: string,
  options?: ApiRequestOptions,
): Promise<Response> {
  const url = buildUrl(path, options?.params)
  const headers = normalizeHeaders(options?.headers)
  const rawBody = options?.body
  const isForm = typeof FormData !== 'undefined' && rawBody instanceof FormData

  if (!isForm && !hasHeader(headers, 'Content-Type')) {
    headers['Content-Type'] = 'application/json'
  }

  if (!options?.skipAuth && !hasHeader(headers, 'Authorization')) {
    const token = options?.token ?? (await getAccessToken())
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  let preparedBody: BodyInit | undefined
  if (rawBody !== undefined && rawBody !== null) {
    preparedBody = isBodyInitLike(rawBody) ? rawBody : JSON.stringify(rawBody)
  }

  const res = await fetchWithTimeout(
    url,
    {
      ...options,
      headers,
      body: preparedBody,
    },
    options?.timeoutMs ?? REQUEST_TIMEOUT_MS,
  )

  if (
    res.status === 401 &&
    !options?._retry &&
    !options?.skipAuth &&
    !isRefreshExcluded(path)
  ) {
    const newAccessToken = await performSingleFlightRefresh()
    const retryHeaders = normalizeHeaders(options?.headers)
    setHeader(retryHeaders, 'Authorization', `Bearer ${newAccessToken}`)

    return executeAuthorizedFetch(path, {
      ...options,
      headers: retryHeaders,
      token: newAccessToken,
      _retry: true,
    })
  }

  return res
}

async function parseErrorResponse(res: Response): Promise<never> {
  const rawText = await res.text().catch(() => '')
  let parsed: unknown = null
  if (rawText) {
    try {
      parsed = JSON.parse(rawText)
    } catch {
      parsed = rawText
    }
  }
  const message = extract_message(
    { status: res.status, data: parsed },
    `Request failed (${res.status})`,
  )
  throw new ApiError(message, res.status, parsed)
}

export async function apiRequest<T>(
  path: string,
  options?: ApiRequestOptions,
): Promise<T> {
  const res = await executeAuthorizedFetch(path, options)

  if (!res.ok) {
    return parseErrorResponse(res)
  }

  if (res.status === 204) {
    return undefined as T
  }

  const rawText = await res.text()
  if (!rawText) {
    return undefined as T
  }

  let json: unknown
  try {
    json = JSON.parse(rawText)
  } catch {
    return rawText as T
  }

  return options?.rawResponse ? (json as T) : unwrapEnvelope<T>(json)
}

function extractFilenameFromHeader(header: string | null): string | null {
  if (!header) return null
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim())
    } catch {
      return utf8Match[1].trim()
    }
  }
  const plainMatch = header.match(/filename="?([^";]+)"?/i)
  return plainMatch?.[1]?.trim() ?? null
}

export const apiClient = {
  get<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'GET' })
  },

  getRaw<T = unknown>(path: string, options?: ApiRequestOptions): Promise<T> {
    return apiRequest<T>(path, {
      ...options,
      method: 'GET',
      rawResponse: true,
    })
  },

  post<T>(
    path: string,
    body?: ApiRequestOptions['body'],
    options?: Omit<ApiRequestOptions, 'body' | 'method'>,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'POST', body })
  },

  put<T>(
    path: string,
    body?: ApiRequestOptions['body'],
    options?: Omit<ApiRequestOptions, 'body' | 'method'>,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'PUT', body })
  },

  patch<T>(
    path: string,
    body?: ApiRequestOptions['body'],
    options?: Omit<ApiRequestOptions, 'body' | 'method'>,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'PATCH', body })
  },

  delete<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'DELETE' })
  },

  async getBlob(
    path: string,
    options?: ApiRequestOptions,
  ): Promise<{ blob: Blob; contentType: string | null; filename: string | null }> {
    const res = await executeAuthorizedFetch(path, {
      ...options,
      method: 'GET',
    })
    if (!res.ok) {
      return parseErrorResponse(res)
    }
    const blob = await res.blob()
    return {
      blob,
      contentType: res.headers.get('content-type'),
      filename: extractFilenameFromHeader(res.headers.get('content-disposition')),
    }
  },
}
