export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://api.feshia.com/api/v1'

export const USE_MOCK_DB =
  (process.env.EXPO_PUBLIC_USE_MOCK_DB ?? 'true') !== 'false'

export const delay = (ms = 160) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

export async function apiRequest<T>(
  path: string,
  options?: RequestInit & { token?: string },
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string> | undefined),
  }
  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.message ?? `Request failed (${res.status})`)
  }

  const json = await res.json()
  return (json?.data ?? json) as T
}
