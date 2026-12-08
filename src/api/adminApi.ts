import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { db } from './mockDb'
import type { SystemSettings, User, UserRole } from './types'

const delay = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms))

export const adminKeys = {
  all: ['admin'] as const,
  users: ['admin', 'users'] as const,
  auditLogs: (roleFilter?: string) => ['admin', 'audit-logs', roleFilter] as const,
  reports: ['admin', 'reports'] as const,
  settings: ['admin', 'settings'] as const,
}

export function useAdminUsers() {
  return useQuery({
    queryKey: adminKeys.users,
    queryFn: async () => {
      await delay()
      return [...db.users]
    },
  })
}

export function useCreateAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      name: string
      email: string
      phone: string
      role: UserRole
      actorId: string
      actorName: string
    }) => {
      await delay(220)
      if (db.users.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())) {
        throw new Error('A user with this email already exists.')
      }
      const user: User = {
        id: `usr-${Date.now()}`,
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        role: payload.role,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      }
      db.users.unshift(user)
      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        actorId: payload.actorId,
        actorName: payload.actorName,
        actorRole: 'SUPER_ADMIN',
        action: 'USER_CREATED',
        entityType: 'User',
        entityId: user.email,
        metadata: { role: user.role },
        createdAt: new Date().toISOString(),
      })
      return user
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

export function useToggleUserStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      userId,
      actorId,
      actorName,
    }: {
      userId: string
      actorId: string
      actorName: string
    }) => {
      await delay(180)
      const user = db.users.find((u) => u.id === userId)
      if (!user) throw new Error('User not found')
      user.status = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        actorId,
        actorName,
        actorRole: 'SUPER_ADMIN',
        action: 'USER_STATUS_UPDATED',
        entityType: 'User',
        entityId: user.email,
        metadata: { status: user.status },
        createdAt: new Date().toISOString(),
      })
      return user
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

export function useAuditLogs(roleFilter?: string) {
  return useQuery({
    queryKey: adminKeys.auditLogs(roleFilter),
    queryFn: async () => {
      await delay()
      if (roleFilter && roleFilter !== 'ALL') {
        return db.auditLogs.filter((l) => l.actorRole === roleFilter)
      }
      return [...db.auditLogs]
    },
  })
}

export function useAdminReports() {
  return useQuery({
    queryKey: adminKeys.reports,
    queryFn: async () => {
      await delay()
      const totalEnquiries = db.enquiries.length
      const qualifiedLeads = db.enquiries.filter((e) =>
        ['Qualified', 'Transferred to Application Admin'].includes(e.leadStatus),
      ).length
      const registeredStudents = db.users.filter((u) => u.role === 'REGISTERED_STUDENT').length
      const totalUniversities = db.universities.length
      const byDestination = db.destinations.map((d) => ({
        country: d.country.split(' (')[0],
        enquiries: db.enquiries.filter((e) =>
          d.country.toLowerCase().includes(e.destinationCountry.toLowerCase()),
        ).length,
      }))
      return {
        totalEnquiries,
        qualifiedLeads,
        registeredStudents,
        totalUniversities,
        conversionRate: totalEnquiries
          ? Math.round((qualifiedLeads / totalEnquiries) * 100)
          : 0,
        byDestination,
      }
    },
  })
}

export function useSystemSettings() {
  return useQuery({
    queryKey: adminKeys.settings,
    queryFn: async () => {
      await delay()
      return { ...db.settings }
    },
  })
}

export function useUpdateSystemSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      payload: Partial<Pick<SystemSettings, 'invitationExpiryHours' | 'apiSyncIntervalHours' | 'enableAiDeepSearch' | 'enableAiChatbot' | 'aiDisclaimerText'>>,
    ) => {
      await delay(200)
      Object.assign(db.settings, payload)
      return { ...db.settings }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.settings })
    },
  })
}

export function useTriggerUniversitySync() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ actorId, actorName }: { actorId: string; actorName: string }) => {
      await delay(450)
      const now = new Date().toISOString()
      db.settings.lastUniversitySyncAt = now
      db.settings.syncHealth = db.settings.syncHealth.map((s) => ({
        ...s,
        lastSync: now,
      }))
      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        actorId,
        actorName,
        actorRole: 'SUPER_ADMIN',
        action: 'UNIVERSITY_SYNC_TRIGGERED',
        entityType: 'System',
        entityId: 'manual-sync',
        metadata: { providers: 'Hipo, Univs, DEQAR, Edlink' },
        createdAt: now,
      })
      return { ...db.settings }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.settings })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}
