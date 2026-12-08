import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { db } from './mockDb'
import type { User, UserRole } from './types'

const delay = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms))

export const notificationKeys = {
  all: ['notifications'] as const,
  byRole: (role: UserRole) => ['notifications', role] as const,
}

export function useRoleNotifications(role?: UserRole) {
  return useQuery({
    queryKey: role ? notificationKeys.byRole(role) : notificationKeys.all,
    enabled: Boolean(role),
    queryFn: async () => {
      await delay()
      return db.notifications
        .filter((n) => n.recipientRole === role || n.recipientRole === 'ALL')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    },
  })
}

export function useMarkNotificationRead(role?: UserRole) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (notificationId: string) => {
      await delay(80)
      const item = db.notifications.find((n) => n.id === notificationId)
      if (item) item.isRead = true
      return item
    },
    onSuccess: () => {
      if (role) {
        queryClient.invalidateQueries({ queryKey: notificationKeys.byRole(role) })
      }
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

export function useMarkAllNotificationsRead(role?: UserRole) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await delay(100)
      db.notifications.forEach((n) => {
        if (n.recipientRole === role || n.recipientRole === 'ALL') {
          n.isRead = true
        }
      })
    },
    onSuccess: () => {
      if (role) {
        queryClient.invalidateQueries({ queryKey: notificationKeys.byRole(role) })
      }
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

export function useUpdateAccountProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      userId,
      name,
      phone,
    }: {
      userId: string
      name: string
      phone: string
    }): Promise<User> => {
      await delay(180)
      const existing = db.users.find((u) => u.id === userId)
      if (!existing) throw new Error('User account not found')
      existing.name = name
      existing.phone = phone

      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        actorId: existing.id,
        actorName: existing.name,
        actorRole: existing.role,
        action: 'PROFILE_UPDATED',
        entityType: 'User',
        entityId: existing.email,
        metadata: { name, phone },
        createdAt: new Date().toISOString(),
      })

      return { ...existing }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}
