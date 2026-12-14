import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/store/authStore'
import {
  apiClient,
  extractPaginationMeta,
  unwrapEnvelope,
} from './client'
import { authKeys } from './authApi'
import type {
  NotificationItem,
  PaginationMeta,
  User,
  UserRole,
} from './types'

export interface NotificationsMeta extends PaginationMeta {
  unreadCount: number
}

export interface NotificationsPageResult {
  items: NotificationItem[]
  meta: NotificationsMeta
}

export interface NotificationsQueryParams {
  page?: number
  limit?: number
  search?: string
}

export interface UpdateAccountProfileInput {
  userId?: string
  name?: string
  phone?: string
  currentPassword?: string
  newPassword?: string
}

interface RawNotification {
  id?: string
  recipientRole?: UserRole | 'ALL'
  role?: UserRole | 'ALL'
  type?: string
  title?: string
  message?: string
  body?: string
  referenceId?: string | null
  entityId?: string | null
  isRead?: boolean
  readAt?: string | null
  createdAt?: string
}

export const notificationKeys = {
  all: ['notifications'] as const,
  byRole: (role: UserRole | 'ALL') => ['notifications', role] as const,
  list: (role?: UserRole, params?: NotificationsQueryParams) =>
    [
      'notifications',
      role ?? 'ALL',
      params?.page ?? 1,
      params?.limit ?? 20,
      params?.search?.trim() ?? '',
    ] as const,
}

function normalizeNotification(
  raw: RawNotification,
  fallbackRole?: UserRole,
  index = 0,
): NotificationItem {
  const isRead =
    typeof raw.isRead === 'boolean' ? raw.isRead : Boolean(raw.readAt)
  const referenceId = raw.referenceId ?? raw.entityId ?? undefined

  return {
    id:
      raw.id && raw.id.trim().length > 0
        ? raw.id
        : `notif-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    recipientRole: raw.recipientRole ?? raw.role ?? fallbackRole ?? 'ALL',
    type: raw.type && raw.type.trim().length > 0 ? raw.type : 'NOTIFICATION',
    title:
      raw.title && raw.title.trim().length > 0 ? raw.title : 'Notification',
    message: raw.message ?? raw.body ?? '',
    referenceId: referenceId ?? undefined,
    isRead,
    createdAt: raw.createdAt ?? new Date().toISOString(),
  }
}

function extractUnreadCount(
  rawPayload: unknown,
  fallbackItems: NotificationItem[],
): number {
  if (
    rawPayload !== null &&
    typeof rawPayload === 'object' &&
    'meta' in rawPayload &&
    (rawPayload as { meta?: unknown }).meta !== null &&
    typeof (rawPayload as { meta?: unknown }).meta === 'object'
  ) {
    const rawUnread = (rawPayload as { meta: Record<string, unknown> }).meta
      .unreadCount
    if (
      typeof rawUnread === 'number' &&
      Number.isFinite(rawUnread) &&
      rawUnread >= 0
    ) {
      return rawUnread
    }
    if (typeof rawUnread === 'string' && rawUnread.trim() !== '') {
      const parsed = Number(rawUnread)
      if (Number.isFinite(parsed) && parsed >= 0) {
        return parsed
      }
    }
  }
  return fallbackItems.filter((item) => !item.isRead).length
}

export function useRoleNotifications(
  role?: UserRole,
  params: NotificationsQueryParams = {},
) {
  const page = params.page && params.page > 0 ? params.page : 1
  const limit = params.limit && params.limit > 0 ? params.limit : 20
  const trimmedSearch = params.search?.trim() ?? ''

  return useQuery<NotificationsPageResult>({
    queryKey: notificationKeys.list(role, {
      page,
      limit,
      search: trimmedSearch,
    }),
    enabled: Boolean(role),
    queryFn: async () => {
      const queryParams: Record<string, string | number> = { page, limit }
      if (trimmedSearch.length > 0) {
        queryParams.search = trimmedSearch
      }

      const rawPayload = await apiClient.getRaw<unknown>('/notifications', {
        params: queryParams,
      })

      const unwrapped = unwrapEnvelope<unknown>(rawPayload)
      const rawArray = Array.isArray(unwrapped)
        ? (unwrapped as RawNotification[])
        : []

      const items = rawArray.map((item, idx) =>
        normalizeNotification(item, role, idx),
      )

      const baseMeta = extractPaginationMeta(
        rawPayload,
        page,
        limit,
        items.length,
      )
      const unreadCount = extractUnreadCount(rawPayload, items)

      return {
        items,
        meta: {
          ...baseMeta,
          unreadCount,
        },
      }
    },
  })
}

export function useMarkNotificationRead(role?: UserRole) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (notificationId: string) => {
      return apiClient.patch<unknown>(
        `/notifications/${encodeURIComponent(notificationId)}/read`,
      )
    },
    onSuccess: () => {
      if (role) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.byRole(role),
        })
      }
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

export function useMarkAllNotificationsRead(role?: UserRole) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<{ markedCount?: number }> => {
      const res = await apiClient.patch<{ markedCount?: number } | undefined>(
        '/notifications/read-all',
      )
      return res ?? {}
    },
    onSuccess: () => {
      if (role) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.byRole(role),
        })
      }
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

export function useUpdateAccountProfile() {
  const queryClient = useQueryClient()
  const { setSession } = useAuth()

  return useMutation({
    mutationFn: async ({
      name,
      phone,
      currentPassword,
      newPassword,
    }: UpdateAccountProfileInput): Promise<User> => {
      const payload: Record<string, string> = {}
      if (name !== undefined) {
        payload.name = name
      }
      if (phone !== undefined) {
        payload.phone = phone
      }
      if (currentPassword && currentPassword.length > 0) {
        payload.currentPassword = currentPassword
      }
      if (newPassword && newPassword.length > 0) {
        payload.newPassword = newPassword
      }

      const updatedUser = await apiClient.patch<User>('/auth/profile', payload)
      await setSession(updatedUser)
      return updatedUser
    },
    onSuccess: async (updatedUser) => {
      queryClient.setQueryData(authKeys.me, updatedUser)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
      void queryClient.invalidateQueries({ queryKey: ['student', 'profile'] })
    },
  })
}
