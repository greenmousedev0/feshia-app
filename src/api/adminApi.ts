import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Platform, Share } from 'react-native'
import {
  apiClient,
  delay,
  extractPaginationMeta,
  unwrapEnvelope,
  USE_MOCK_DB,
} from './client'
import { db } from './mockDb'
import { normalizeUniversity } from './publicApi'
import { normalizePaymentRecord } from './studentApi'
import type {
  AuditLog,
  PaginatedResult,
  PaymentConfig,
  PaymentStats,
  PaymentStatsPeriod,
  StudentPayment,
  SyncProviderHealthItem,
  SyncProviderStatus,
  SyncRecentSourceItem,
  University,
  User,
  UserRole,
  UserStatus,
} from './types'

type RawRecord = Record<string, unknown>

export const DEFAULT_SYNC_COUNTRIES = [
  'United Kingdom',
  'United States',
  'Canada',
  'Germany',
  'China',
  'Russia',
]

export const PAYMENT_STATS_PERIODS: { value: PaymentStatsPeriod; label: string }[] = [
  { value: 'all_time', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'this_week', label: 'This Week' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_year', label: 'This Year' },
  { value: 'last_year', label: 'Last Year' },
]

export interface AuditLogsParams {
  role?: string
  search?: string
  page?: number
}

export interface AdminUniversitiesParams {
  search?: string
  country?: string
  featuredOnly?: boolean
  page?: number
  limit?: number
}

export interface AdminPaymentsParams {
  page?: number
  limit?: number
  search?: string
  status?: string
}

export interface AdminReportsData {
  totalEnquiries: number
  invitationsSent: number
  invitationsUsed: number
  registeredStudentsLinked: number
  transferredApplications: number
  byStatus: Record<string, number>
  bySource: Record<string, number>
  applicationsTotal: number
  applicationsByStage: Record<string, number>
  cachedUniversities: number
  totalUpserted: number
  lastSyncedAt: string | null
  syncHealth: SyncProviderHealthItem[]
  recentSources: SyncRecentSourceItem[]
}

export interface LiveAdminSettings {
  invitation_token_expiry_hours: number
  university_sync_countries: string[]
  cachedUniversities: number
  totalUpserted: number
  syncHealth: SyncProviderHealthItem[]
  recentSources: SyncRecentSourceItem[]
  lastUniversitySyncAt: string | null
}

export interface ReceiptDownloadResult {
  filename: string
  contentType: string
  size: number
  downloaded: boolean
}

export const adminKeys = {
  all: ['admin'] as const,
  users: ['admin', 'users'] as const,
  auditLogs: (params?: AuditLogsParams) => ['admin', 'audit-logs', params ?? {}] as const,
  reports: ['admin', 'reports'] as const,
  settings: ['admin', 'settings'] as const,
  universities: (params?: AdminUniversitiesParams) =>
    ['admin', 'universities', params ?? {}] as const,
  countries: ['admin', 'countries'] as const,
  paymentSettings: ['admin', 'payment-settings'] as const,
  paymentStats: (period: PaymentStatsPeriod) =>
    ['admin', 'payment-stats', period] as const,
  payments: (params?: AdminPaymentsParams) => ['admin', 'payments', params ?? {}] as const,
  paymentDetail: (id: string) => ['admin', 'payment-detail', id] as const,
}

// ---------------------------------------------------------------------------
// Mock State (used only when USE_MOCK_DB is true)
// ---------------------------------------------------------------------------

let mockSyncCountries = [...DEFAULT_SYNC_COUNTRIES]

let mockPaymentConfig: PaymentConfig = {
  enabled: true,
  amount: 50000,
  currency: 'NGN',
  description: 'FESHIA Application Processing Fee',
  publicKeyConfigured: true,
  publicKey: 'pk_test_feshia_mock',
}

const mockPayments: StudentPayment[] = [
  {
    id: 'pay-1',
    enquiryId: 'enq-1',
    enquiryReference: 'FSH-2026-1042',
    studentId: 'usr-student-1',
    studentName: 'Amara Okafor',
    studentEmail: 'amara.okafor@example.com',
    amount: 50000,
    currency: 'NGN',
    status: 'PAID',
    reference: 'FSH-PAY-20261201-01',
    description: 'FESHIA Application Processing Fee',
    customMessage: 'Please complete your processing fee to initiate UCL application.',
    channel: 'card',
    gatewayResponse: 'Successful',
    paidAt: '2026-12-01T10:25:00Z',
    createdAt: '2026-12-01T10:20:00Z',
    student: {
      id: 'usr-student-1',
      name: 'Amara Okafor',
      email: 'amara.okafor@example.com',
    },
    enquiry: {
      id: 'enq-1',
      referenceNumber: 'FSH-2026-1042',
      programmeInterest: 'MSc Data Science & Artificial Intelligence',
      destinationCountry: 'United Kingdom',
    },
  },
  {
    id: 'pay-2',
    enquiryId: 'enq-2',
    enquiryReference: 'FSH-2026-1088',
    studentId: 'usr-student-2',
    studentName: 'Kofi Mensah',
    studentEmail: 'kofi.mensah@example.com',
    amount: 50000,
    currency: 'NGN',
    status: 'PENDING',
    reference: 'FSH-PAY-20261210-02',
    description: 'FESHIA Application Processing Fee',
    customMessage: 'Awaiting transfer confirmation.',
    channel: null,
    gatewayResponse: null,
    paidAt: null,
    createdAt: '2026-12-10T14:15:00Z',
  },
]

// ---------------------------------------------------------------------------
// Normalizers
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is RawRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function asString(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : null
  }
  return null
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function normalizeUserRole(value: unknown, fallback: UserRole = 'REGISTERED_STUDENT'): UserRole {
  const upper = asString(value)?.toUpperCase()
  if (
    upper === 'REGISTERED_STUDENT' ||
    upper === 'CUSTOMER_REP' ||
    upper === 'APPLICATION_ADMIN' ||
    upper === 'ARTICLE_ADMIN' ||
    upper === 'SUPER_ADMIN'
  ) {
    return upper
  }
  return fallback
}

function normalizeUserStatus(value: unknown): UserStatus {
  const upper = asString(value)?.toUpperCase()
  if (upper === 'ACTIVE' || upper === 'INACTIVE' || upper === 'SUSPENDED') {
    return upper
  }
  return 'ACTIVE'
}

function normalizeUser(raw: unknown): User {
  const r = isRecord(raw) ? raw : {}
  return {
    id: asString(r.id) ?? '',
    name: asString(r.name) ?? asString(r.fullName) ?? 'Unknown User',
    email: asString(r.email) ?? '',
    phone: asString(r.phone) ?? undefined,
    role: normalizeUserRole(r.role),
    status: normalizeUserStatus(r.status),
    emailVerifiedAt: asString(r.emailVerifiedAt) ?? asString(r.email_verified_at) ?? null,
    mustChangePassword:
      r.mustChangePassword !== undefined ? Boolean(r.mustChangePassword) : undefined,
    createdAt: asString(r.createdAt) ?? asString(r.created_at) ?? undefined,
  }
}

function normalizeAuditLog(raw: unknown): AuditLog {
  const r = isRecord(raw) ? raw : {}
  const actor = isRecord(r.actor) ? r.actor : null
  const rawMeta = isRecord(r.metadata) ? r.metadata : {}
  const metadata: Record<string, string> = {}
  for (const [k, v] of Object.entries(rawMeta)) {
    if (v !== undefined && v !== null) {
      metadata[k] = typeof v === 'string' ? v : JSON.stringify(v)
    }
  }

  return {
    id: asString(r.id) ?? `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorId: asString(r.actorId) ?? asString(actor?.id) ?? '',
    actorName: asString(r.actorName) ?? asString(actor?.name) ?? 'System',
    actorRole: normalizeUserRole(r.actorRole ?? actor?.role, 'SUPER_ADMIN'),
    action: asString(r.action) ?? 'ACTION',
    entityType: asString(r.entityType) ?? 'Entity',
    entityId: asString(r.entityId) ?? '',
    metadata,
    createdAt: asString(r.createdAt) ?? asString(r.created_at) ?? new Date().toISOString(),
  }
}

function normalizeCountMap(raw: unknown): Record<string, number> {
  if (isRecord(raw)) {
    const out: Record<string, number> = {}
    for (const [k, v] of Object.entries(raw)) {
      const n = asNumber(v)
      if (n !== null) {
        out[k] = n
      }
    }
    return out
  }
  if (Array.isArray(raw)) {
    const out: Record<string, number> = {}
    for (const item of raw) {
      if (!isRecord(item)) continue
      const key =
        asString(item.status) ??
        asString(item.source) ??
        asString(item.stage) ??
        asString(item.label) ??
        asString(item.name)
      const count = asNumber(item.count) ?? asNumber(item.total) ?? asNumber(item.value)
      if (key && count !== null) {
        out[key] = count
      }
    }
    return out
  }
  return {}
}

function normalizeSyncStatus(value: unknown): SyncProviderStatus {
  const upper = asString(value)?.toUpperCase()
  if (
    upper === 'HEALTHY' ||
    upper === 'DEGRADED' ||
    upper === 'SUCCESS' ||
    upper === 'FAILED' ||
    upper === 'SKIPPED'
  ) {
    return upper
  }
  return 'HEALTHY'
}

export function normalizeSyncHealthBlock(rawInput: unknown): {
  cachedUniversities: number
  lastSyncedAt: string | null
  totalUpserted: number
  syncHealth: SyncProviderHealthItem[]
  recentSources: SyncRecentSourceItem[]
} {
  const raw = isRecord(rawInput) ? rawInput : {}
  const providerHealth = isRecord(raw.providerHealth) ? raw.providerHealth : null
  const blockLastSyncedAt =
    asString(raw.lastSyncedAt) ??
    asString(providerHealth?.lastSyncedAt) ??
    null

  const rawProviders = Array.isArray(providerHealth?.providers)
    ? providerHealth.providers
    : Array.isArray(raw.providers)
      ? raw.providers
      : Array.isArray(raw.syncHealth)
        ? raw.syncHealth
        : []

  const nowIso = new Date().toISOString()

  const syncHealth: SyncProviderHealthItem[] = rawProviders
    .filter(isRecord)
    .map((p) => {
      const upserted = asNumber(p.upserted) ?? undefined
      const fetched = asNumber(p.fetched) ?? undefined
      const recordsCount =
        upserted ?? fetched ?? asNumber(p.recordsCount) ?? 0
      const lastSync =
        asString(p.lastRunAt) ??
        asString(p.lastSyncedAt) ??
        asString(p.lastSync) ??
        blockLastSyncedAt ??
        nowIso

      return {
        provider: asString(p.provider) ?? 'Unknown',
        status: normalizeSyncStatus(p.status),
        recordsCount,
        fetched,
        upserted,
        durationMs: asNumber(p.durationMs) ?? undefined,
        rateLimited:
          p.rateLimited !== undefined ? Boolean(p.rateLimited) : undefined,
        error: asString(p.error) ?? undefined,
        lastSync,
      }
    })

  const rawRecentSources = Array.isArray(raw.recentSources) ? raw.recentSources : []
  const recentSources: SyncRecentSourceItem[] = rawRecentSources
    .filter(isRecord)
    .map((s) => ({
      id: asString(s.id) ?? '',
      universityId: asString(s.universityId) ?? '',
      provider: asString(s.provider) ?? '',
      sourceUrl: asString(s.sourceUrl) ?? '',
      lastSyncedAt: asString(s.lastSyncedAt) ?? blockLastSyncedAt ?? nowIso,
    }))
    .filter((s) => s.provider.length > 0 && s.sourceUrl.length > 0)

  const sumUpserted = syncHealth.reduce(
    (acc, item) => acc + (item.upserted ?? item.recordsCount ?? 0),
    0,
  )
  const totalUpserted = asNumber(providerHealth?.totalUpserted) ?? sumUpserted

  return {
    cachedUniversities: asNumber(raw.cachedUniversities) ?? 0,
    lastSyncedAt: blockLastSyncedAt,
    totalUpserted,
    syncHealth,
    recentSources,
  }
}

function normalizePaymentConfig(rawInput: unknown): PaymentConfig {
  const raw = isRecord(rawInput) ? rawInput : {}
  const publicKey = asString(raw.publicKey) ?? null
  return {
    enabled: Boolean(raw.enabled),
    amount: asNumber(raw.amount) ?? 0,
    currency: asString(raw.currency) ?? 'NGN',
    description: asString(raw.description) ?? 'FESHIA Application Processing Fee',
    publicKeyConfigured:
      raw.publicKeyConfigured !== undefined
        ? Boolean(raw.publicKeyConfigured)
        : Boolean(publicKey),
    publicKey,
  }
}

function normalizePaymentStats(rawInput: unknown): PaymentStats {
  const raw = isRecord(rawInput) ? rawInput : {}
  const transactions = isRecord(raw.transactions) ? raw.transactions : {}
  const byStatus = isRecord(transactions.byStatus) ? transactions.byStatus : {}
  const revenue = isRecord(raw.revenue) ? raw.revenue : {}
  const avg = isRecord(revenue.averagePayment) ? revenue.averagePayment : null
  const outstanding = isRecord(revenue.outstanding) ? revenue.outstanding : null
  const fee = isRecord(raw.configuredFee) ? raw.configuredFee : {}

  const paidCount =
    asNumber(byStatus.PAID) ??
    asNumber(byStatus.SUCCESS) ??
    asNumber(revenue.paidCount) ??
    0
  const pendingCount =
    asNumber(byStatus.PENDING) ??
    asNumber(outstanding?.pendingCount) ??
    0
  const failedCount = asNumber(byStatus.FAILED) ?? 0
  const totalTransactions =
    asNumber(transactions.total) ?? paidCount + pendingCount + failedCount

  const rawSeries = Array.isArray(raw.timeseries) ? raw.timeseries : []
  const timeseries = rawSeries.filter(isRecord).map((pt) => ({
    period: asString(pt.period) ?? '',
    revenue: asNumber(pt.revenue) ?? 0,
    paidCount: asNumber(pt.paidCount) ?? 0,
    transactions: asNumber(pt.transactions) ?? 0,
  }))

  return {
    totalTransactions,
    paidCount,
    pendingCount,
    failedCount,
    paidRate: asNumber(transactions.paidRate) ?? 0,
    revenueAmount: asNumber(revenue.amount) ?? 0,
    revenueCurrency: asString(revenue.currency) ?? asString(fee.currency) ?? 'NGN',
    revenuePaidCount: asNumber(revenue.paidCount) ?? paidCount,
    averagePaymentAmount: avg ? asNumber(avg.amount) : null,
    outstandingAmount: outstanding ? (asNumber(outstanding.amount) ?? 0) : 0,
    outstandingCount: outstanding ? (asNumber(outstanding.pendingCount) ?? pendingCount) : pendingCount,
    growthPercent:
      revenue.growthPercent !== null && revenue.growthPercent !== undefined
        ? asNumber(revenue.growthPercent)
        : null,
    configuredFee: {
      enabled: Boolean(fee.enabled),
      amount: asNumber(fee.amount) ?? 0,
      currency: asString(fee.currency) ?? 'NGN',
    },
    timeseries,
    generatedAt: asString(raw.generatedAt) ?? null,
  }
}

export function formatCurrency(amount: number, currency = 'NGN'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0
  const code = (currency || 'NGN').trim().toUpperCase()
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2,
    }).format(safeAmount)
  } catch {
    return `${code} ${safeAmount.toLocaleString()}`
  }
}

// ---------------------------------------------------------------------------
// Users Hooks
// ---------------------------------------------------------------------------

export function useAdminUsers() {
  return useQuery({
    queryKey: adminKeys.users,
    queryFn: async (): Promise<User[]> => {
      if (USE_MOCK_DB) {
        await delay()
        return [...db.users]
      }
      const raw = await apiClient.get<unknown>('/admin/users')
      const list = Array.isArray(raw)
        ? raw
        : isRecord(raw) && Array.isArray(raw.items)
          ? raw.items
          : isRecord(raw) && Array.isArray(raw.users)
            ? raw.users
            : []
      return list.map(normalizeUser)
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
      password: string
      role: UserRole
      actorId?: string
      actorName?: string
    }): Promise<User> => {
      if (USE_MOCK_DB) {
        await delay(220)
        if (db.users.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())) {
          throw new Error('A user with this email already exists.')
        }
        const user: User = {
          id: `usr-${Date.now()}`,
          name: payload.name.trim(),
          email: payload.email.trim(),
          phone: payload.phone.trim(),
          role: payload.role,
          status: 'ACTIVE',
          createdAt: new Date().toISOString(),
        }
        db.users.unshift(user)
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: payload.actorId ?? 'usr-super-1',
          actorName: payload.actorName ?? 'Super Admin',
          actorRole: 'SUPER_ADMIN',
          action: 'USER_CREATED',
          entityType: 'User',
          entityId: user.email,
          metadata: { role: user.role },
          createdAt: new Date().toISOString(),
        })
        return user
      }

      // Note: actorId/actorName are intentionally NOT sent to the live API
      const raw = await apiClient.post<unknown>('/admin/users', {
        name: payload.name.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        password: payload.password,
        role: payload.role,
      })
      return normalizeUser(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      userId: string
      name: string
      phone: string
      role: UserRole
      actorId?: string
      actorName?: string
    }): Promise<User> => {
      if (USE_MOCK_DB) {
        await delay(180)
        const target = db.users.find((u) => u.id === payload.userId)
        if (!target) throw new Error('User not found')
        target.name = payload.name.trim()
        target.phone = payload.phone.trim()
        target.role = payload.role
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: payload.actorId ?? 'usr-super-1',
          actorName: payload.actorName ?? 'Super Admin',
          actorRole: 'SUPER_ADMIN',
          action: 'USER_UPDATED',
          entityType: 'User',
          entityId: target.email,
          metadata: { role: target.role },
          createdAt: new Date().toISOString(),
        })
        return { ...target }
      }

      const raw = await apiClient.patch<unknown>(
        `/admin/users/${encodeURIComponent(payload.userId)}`,
        {
          name: payload.name.trim(),
          phone: payload.phone.trim(),
          role: payload.role,
        },
      )
      return normalizeUser(raw)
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
      status,
      actorId,
      actorName,
    }: {
      userId: string
      status?: UserStatus
      actorId?: string
      actorName?: string
    }): Promise<User> => {
      if (USE_MOCK_DB) {
        await delay(180)
        const user = db.users.find((u) => u.id === userId)
        if (!user) throw new Error('User not found')
        const nextStatus: UserStatus =
          status ?? (user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')
        user.status = nextStatus
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: actorId ?? 'usr-super-1',
          actorName: actorName ?? 'Super Admin',
          actorRole: 'SUPER_ADMIN',
          action: 'USER_STATUS_UPDATED',
          entityType: 'User',
          entityId: user.email,
          metadata: { status: user.status },
          createdAt: new Date().toISOString(),
        })
        return { ...user }
      }

      let nextStatus = status
      if (!nextStatus) {
        const cached = queryClient.getQueryData<User[]>(adminKeys.users)
        const existing = cached?.find((u) => u.id === userId)
        nextStatus = existing?.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
      }

      const raw = await apiClient.patch<unknown>(
        `/admin/users/${encodeURIComponent(userId)}/status`,
        { status: nextStatus },
      )
      return normalizeUser(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

export function useDeleteAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      userId,
      actorId,
      actorName,
    }: {
      userId: string
      actorId?: string
      actorName?: string
    }): Promise<void> => {
      if (USE_MOCK_DB) {
        await delay(180)
        const idx = db.users.findIndex((u) => u.id === userId)
        if (idx === -1) throw new Error('User not found')
        const [removed] = db.users.splice(idx, 1)
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: actorId ?? 'usr-super-1',
          actorName: actorName ?? 'Super Admin',
          actorRole: 'SUPER_ADMIN',
          action: 'USER_DELETED',
          entityType: 'User',
          entityId: removed.email,
          metadata: { role: removed.role },
          createdAt: new Date().toISOString(),
        })
        return
      }

      await apiClient.delete<unknown>(
        `/admin/users/${encodeURIComponent(userId)}`,
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

export function useResendUserVerification() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (userId: string): Promise<{ message: string }> => {
      if (USE_MOCK_DB) {
        await delay(180)
        const user = db.users.find((u) => u.id === userId)
        if (!user) throw new Error('User not found')
        return { message: `Verification email resent to ${user.email}.` }
      }
      const raw = await apiClient.post<unknown>(
        `/admin/users/${encodeURIComponent(userId)}/resend-verification`,
      )
      const r = isRecord(raw) ? raw : {}
      return {
        message: asString(r.message) ?? 'Verification email resent.',
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

// ---------------------------------------------------------------------------
// Audit Logs Hook
// ---------------------------------------------------------------------------

export function useAuditLogs(params: AuditLogsParams = {}) {
  const page = params.page ?? 1
  const role = params.role && params.role !== 'ALL' ? params.role : undefined
  const search = params.search?.trim() || undefined

  return useQuery({
    queryKey: adminKeys.auditLogs({ role: params.role, search, page }),
    queryFn: async (): Promise<PaginatedResult<AuditLog>> => {
      if (USE_MOCK_DB) {
        await delay()
        let filtered = [...db.auditLogs]
        if (role) {
          filtered = filtered.filter((l) => l.actorRole === role)
        }
        if (search) {
          const q = search.toLowerCase()
          filtered = filtered.filter(
            (l) =>
              l.actorName.toLowerCase().includes(q) ||
              l.action.toLowerCase().includes(q) ||
              l.entityType.toLowerCase().includes(q) ||
              l.entityId.toLowerCase().includes(q),
          )
        }
        const limit = 25
        const total = filtered.length
        const start = (page - 1) * limit
        const items = filtered.slice(start, start + limit)
        return {
          items,
          meta: {
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          },
        }
      }

      const raw = await apiClient.getRaw<unknown>('/admin/audit-logs', {
        params: {
          role,
          search,
          page,
          limit: 25,
        },
      })
      const unwrapped = unwrapEnvelope<unknown>(raw)
      const rawList = Array.isArray(unwrapped)
        ? unwrapped
        : isRecord(unwrapped) && Array.isArray(unwrapped.items)
          ? unwrapped.items
          : []
      const items = rawList.map(normalizeAuditLog)
      const meta = extractPaginationMeta(raw, page, 25, items.length)
      return { items, meta }
    },
  })
}

// ---------------------------------------------------------------------------
// Reports Hook (aggregate of 4 calls)
// ---------------------------------------------------------------------------

export function useAdminReports() {
  return useQuery({
    queryKey: adminKeys.reports,
    queryFn: async (): Promise<AdminReportsData> => {
      if (USE_MOCK_DB) {
        await delay()
        const byStatus: Record<string, number> = {}
        const bySource: Record<string, number> = {}
        for (const e of db.enquiries) {
          byStatus[e.leadStatus] = (byStatus[e.leadStatus] ?? 0) + 1
          bySource[e.source] = (bySource[e.source] ?? 0) + 1
        }
        const applicationsByStage: Record<string, number> = {}
        for (const app of db.applications) {
          applicationsByStage[app.processingStatus] =
            (applicationsByStage[app.processingStatus] ?? 0) + 1
        }
        const totalUpserted = db.settings.syncHealth.reduce(
          (acc, s) => acc + s.recordsCount,
          0,
        )
        return {
          totalEnquiries: db.enquiries.length,
          invitationsSent: db.invitations.length,
          invitationsUsed: db.invitations.filter((i) => i.status === 'USED').length,
          registeredStudentsLinked: db.enquiries.filter((e) => Boolean(e.studentUserId)).length,
          transferredApplications: db.applications.length,
          byStatus,
          bySource,
          applicationsTotal: db.applications.length,
          applicationsByStage,
          cachedUniversities: db.universities.length,
          totalUpserted,
          lastSyncedAt: db.settings.lastUniversitySyncAt,
          syncHealth: [...db.settings.syncHealth],
          recentSources: [],
        }
      }

      const [leadsRaw, conversionsRaw, applicationsRaw, syncHealthRaw] =
        await Promise.all([
          apiClient.get<unknown>('/admin/reports/leads'),
          apiClient.get<unknown>('/admin/reports/conversions'),
          apiClient.get<unknown>('/admin/reports/applications'),
          apiClient.get<unknown>('/admin/reports/sync-health'),
        ])

      const leads = isRecord(leadsRaw) ? leadsRaw : {}
      const conversions = isRecord(conversionsRaw) ? conversionsRaw : {}
      const applications = isRecord(applicationsRaw) ? applicationsRaw : {}
      const syncBlock = normalizeSyncHealthBlock(syncHealthRaw)

      return {
        totalEnquiries:
          asNumber(conversions.totalEnquiries) ?? asNumber(leads.total) ?? 0,
        invitationsSent: asNumber(conversions.invitationsSent) ?? 0,
        invitationsUsed: asNumber(conversions.invitationsUsed) ?? 0,
        registeredStudentsLinked:
          asNumber(conversions.registeredStudentsLinked) ?? 0,
        transferredApplications:
          asNumber(conversions.transferredApplications) ?? 0,
        byStatus: normalizeCountMap(leads.byStatus),
        bySource: normalizeCountMap(leads.bySource),
        applicationsTotal: asNumber(applications.total) ?? 0,
        applicationsByStage: normalizeCountMap(applications.byStage),
        cachedUniversities: syncBlock.cachedUniversities,
        totalUpserted: syncBlock.totalUpserted,
        lastSyncedAt: syncBlock.lastSyncedAt,
        syncHealth: syncBlock.syncHealth,
        recentSources: syncBlock.recentSources,
      }
    },
  })
}

// ---------------------------------------------------------------------------
// Settings, University Sync & Embeddings Reindex Hooks
// ---------------------------------------------------------------------------

export function useSystemSettings() {
  return useQuery({
    queryKey: adminKeys.settings,
    queryFn: async (): Promise<LiveAdminSettings> => {
      if (USE_MOCK_DB) {
        await delay()
        const totalUpserted = db.settings.syncHealth.reduce(
          (acc, s) => acc + s.recordsCount,
          0,
        )
        return {
          invitation_token_expiry_hours: db.settings.invitationExpiryHours,
          university_sync_countries: [...mockSyncCountries],
          cachedUniversities: db.universities.length,
          totalUpserted,
          syncHealth: [...db.settings.syncHealth],
          recentSources: [],
          lastUniversitySyncAt: db.settings.lastUniversitySyncAt,
        }
      }

      const [settingsRaw, syncHealthRaw] = await Promise.all([
        apiClient.get<unknown>('/admin/settings'),
        apiClient.get<unknown>('/admin/reports/sync-health').catch(() => null),
      ])

      const root = isRecord(settingsRaw) ? settingsRaw : {}
      const s = isRecord(root.settings) ? root.settings : root

      const expiry =
        asNumber(s.invitation_token_expiry_hours) ??
        asNumber(root.invitation_token_expiry_hours) ??
        72

      const rawCountries = Array.isArray(s.university_sync_countries)
        ? s.university_sync_countries
        : Array.isArray(root.university_sync_countries)
          ? root.university_sync_countries
          : DEFAULT_SYNC_COUNTRIES
      const countries = rawCountries
        .map((c) => asString(c))
        .filter((c): c is string => Boolean(c))

      const syncSource =
        syncHealthRaw ??
        s.university_sync_health ??
        root.university_sync_health ??
        {}
      const syncBlock = normalizeSyncHealthBlock(syncSource)

      return {
        invitation_token_expiry_hours: expiry,
        university_sync_countries:
          countries.length > 0 ? countries : [...DEFAULT_SYNC_COUNTRIES],
        cachedUniversities: syncBlock.cachedUniversities,
        totalUpserted: syncBlock.totalUpserted,
        syncHealth: syncBlock.syncHealth,
        recentSources: syncBlock.recentSources,
        lastUniversitySyncAt: syncBlock.lastSyncedAt,
      }
    },
  })
}

export function useUpdateSystemSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      invitation_token_expiry_hours: number
      university_sync_countries: string[]
    }): Promise<LiveAdminSettings> => {
      if (USE_MOCK_DB) {
        await delay(200)
        db.settings.invitationExpiryHours = payload.invitation_token_expiry_hours
        mockSyncCountries = [...payload.university_sync_countries]
        const totalUpserted = db.settings.syncHealth.reduce(
          (acc, s) => acc + s.recordsCount,
          0,
        )
        return {
          invitation_token_expiry_hours: db.settings.invitationExpiryHours,
          university_sync_countries: [...mockSyncCountries],
          cachedUniversities: db.universities.length,
          totalUpserted,
          syncHealth: [...db.settings.syncHealth],
          recentSources: [],
          lastUniversitySyncAt: db.settings.lastUniversitySyncAt,
        }
      }

      const raw = await apiClient.patch<unknown>('/admin/settings', {
        settings: {
          invitation_token_expiry_hours: payload.invitation_token_expiry_hours,
          university_sync_countries: payload.university_sync_countries,
        },
      })
      const root = isRecord(raw) ? raw : {}
      const s = isRecord(root.settings) ? root.settings : root
      const syncBlock = normalizeSyncHealthBlock(
        s.university_sync_health ?? root.university_sync_health ?? {},
      )

      return {
        invitation_token_expiry_hours:
          asNumber(s.invitation_token_expiry_hours) ??
          payload.invitation_token_expiry_hours,
        university_sync_countries: Array.isArray(s.university_sync_countries)
          ? s.university_sync_countries
              .map((c) => asString(c))
              .filter((c): c is string => Boolean(c))
          : payload.university_sync_countries,
        cachedUniversities: syncBlock.cachedUniversities,
        totalUpserted: syncBlock.totalUpserted,
        syncHealth: syncBlock.syncHealth,
        recentSources: syncBlock.recentSources,
        lastUniversitySyncAt: syncBlock.lastSyncedAt,
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.settings })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

export function useTriggerUniversitySync() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload?: {
      countries?: string[]
      actorId?: string
      actorName?: string
    }) => {
      const countries =
        payload?.countries && payload.countries.length > 0
          ? payload.countries
          : DEFAULT_SYNC_COUNTRIES

      if (USE_MOCK_DB) {
        await delay(450)
        const now = new Date().toISOString()
        db.settings.lastUniversitySyncAt = now
        db.settings.syncHealth = db.settings.syncHealth.map((s) => ({
          ...s,
          lastSync: now,
        }))
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: payload?.actorId ?? 'usr-super-1',
          actorName: payload?.actorName ?? 'Super Admin',
          actorRole: 'SUPER_ADMIN',
          action: 'UNIVERSITY_SYNC_TRIGGERED',
          entityType: 'System',
          entityId: 'manual-sync',
          metadata: { countries: countries.join(', ') },
          createdAt: now,
        })
        return { ok: true }
      }

      return apiClient.post<unknown>('/admin/universities/sync', {
        countries,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.settings })
      queryClient.invalidateQueries({ queryKey: adminKeys.reports })
      queryClient.invalidateQueries({ queryKey: ['admin', 'universities'] })
      queryClient.invalidateQueries({ queryKey: adminKeys.countries })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'universities'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'countries'] })
    },
  })
}

export function useReindexEmbeddings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload?: {
      entityType?: string
      forceReindex?: boolean
    }): Promise<{ message: string }> => {
      if (USE_MOCK_DB) {
        await delay(350)
        return { message: 'AI search embeddings reindexed successfully.' }
      }
      const raw = await apiClient.post<unknown>(
        '/admin/search/reindex-embeddings',
        {
          entityType: payload?.entityType ?? 'all',
          forceReindex: payload?.forceReindex ?? false,
        },
      )
      const r = isRecord(raw) ? raw : {}
      return {
        message:
          asString(r.message) ?? 'AI search embeddings reindex started.',
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

// ---------------------------------------------------------------------------
// Admin Universities & Countries Hooks
// ---------------------------------------------------------------------------

export function useAdminUniversities(params: AdminUniversitiesParams = {}) {
  const page = params.page ?? 1
  const limit = params.limit ?? 20
  const search = params.search?.trim() || undefined
  const country =
    params.country && params.country !== 'ALL' ? params.country : undefined
  const featuredOnly = Boolean(params.featuredOnly)

  return useQuery({
    queryKey: adminKeys.universities({
      search,
      country,
      featuredOnly,
      page,
      limit,
    }),
    queryFn: async (): Promise<PaginatedResult<University>> => {
      if (USE_MOCK_DB) {
        await delay()
        let filtered = [...db.universities]
        if (search) {
          const q = search.toLowerCase()
          filtered = filtered.filter(
            (u) =>
              u.name.toLowerCase().includes(q) ||
              u.country.toLowerCase().includes(q) ||
              (u.domain?.toLowerCase().includes(q) ?? false),
          )
        }
        if (country) {
          filtered = filtered.filter(
            (u) => u.country.toLowerCase() === country.toLowerCase(),
          )
        }
        if (featuredOnly) {
          filtered = filtered.filter((u) => u.isFeatured)
        }
        const total = filtered.length
        const start = (page - 1) * limit
        return {
          items: filtered.slice(start, start + limit),
          meta: {
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          },
        }
      }

      const raw = await apiClient.getRaw<unknown>('/public/universities', {
        params: {
          search,
          country,
          featured: featuredOnly ? true : undefined,
          page,
          limit,
        },
      })
      const unwrapped = unwrapEnvelope<unknown>(raw)
      const list = Array.isArray(unwrapped)
        ? unwrapped
        : isRecord(unwrapped) && Array.isArray(unwrapped.items)
          ? unwrapped.items
          : []
      const items = list.map(normalizeUniversity)
      const meta = extractPaginationMeta(raw, page, limit, items.length)
      return { items, meta }
    },
  })
}

export function useAdminCountries() {
  return useQuery({
    queryKey: adminKeys.countries,
    queryFn: async (): Promise<string[]> => {
      if (USE_MOCK_DB) {
        await delay(100)
        const set = new Set<string>()
        for (const u of db.universities) {
          if (u.country.trim()) set.add(u.country.trim())
        }
        for (const c of DEFAULT_SYNC_COUNTRIES) {
          set.add(c)
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b))
      }

      const raw = await apiClient.get<unknown>('/public/countries')
      const list = Array.isArray(raw)
        ? raw
        : isRecord(raw) && Array.isArray(raw.items)
          ? raw.items
          : []
      const set = new Set<string>()
      for (const item of list) {
        if (typeof item === 'string') {
          const t = item.trim()
          if (t) set.add(t)
        } else if (isRecord(item)) {
          const name = asString(item.country) ?? asString(item.name)
          if (name) set.add(name)
        }
      }
      return Array.from(set).sort((a, b) => a.localeCompare(b))
    },
  })
}

export function useToggleUniversityFeatured() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      universityId,
      isFeatured,
    }: {
      universityId: string
      isFeatured: boolean
    }): Promise<University> => {
      if (USE_MOCK_DB) {
        await delay(180)
        const uni = db.universities.find((u) => u.id === universityId)
        if (!uni) throw new Error('University not found')
        uni.isFeatured = isFeatured
        return { ...uni }
      }

      const raw = await apiClient.patch<unknown>(
        `/admin/universities/${encodeURIComponent(universityId)}/featured`,
        { isFeatured },
      )
      return normalizeUniversity(raw)
    },
    onMutate: async ({ universityId, isFeatured }) => {
      await queryClient.cancelQueries({ queryKey: ['admin', 'universities'] })
      const previous = queryClient.getQueriesData<PaginatedResult<University>>({
        queryKey: ['admin', 'universities'],
      })
      queryClient.setQueriesData<PaginatedResult<University>>(
        { queryKey: ['admin', 'universities'] },
        (old) => {
          if (!old) return old
          return {
            ...old,
            items: old.items.map((u) =>
              u.id === universityId ? { ...u, isFeatured } : u,
            ),
          }
        },
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        for (const [key, data] of context.previous) {
          queryClient.setQueryData(key, data)
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'universities'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'universities'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

// ---------------------------------------------------------------------------
// Payment Settings & Payments Admin Hooks
// ---------------------------------------------------------------------------

export function useAdminPaymentSettings() {
  return useQuery({
    queryKey: adminKeys.paymentSettings,
    queryFn: async (): Promise<PaymentConfig> => {
      if (USE_MOCK_DB) {
        await delay()
        return { ...mockPaymentConfig }
      }
      const raw = await apiClient.get<unknown>('/admin/payment-settings')
      return normalizePaymentConfig(raw)
    },
  })
}

export function useUpdatePaymentSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      enabled: boolean
      amount: number
      currency: string
      description: string
    }): Promise<PaymentConfig> => {
      const cleanBody = {
        enabled: payload.enabled,
        amount: Number(payload.amount),
        currency: payload.currency.trim() || 'NGN',
        description: payload.description.trim(),
      }
      if (USE_MOCK_DB) {
        await delay(200)
        mockPaymentConfig = {
          ...mockPaymentConfig,
          ...cleanBody,
        }
        return { ...mockPaymentConfig }
      }
      const raw = await apiClient.patch<unknown>(
        '/admin/payment-settings',
        cleanBody,
      )
      return normalizePaymentConfig(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.paymentSettings })
      queryClient.invalidateQueries({ queryKey: ['admin', 'payment-stats'] })
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      queryClient.invalidateQueries({ queryKey: ['payment-config'] })
      queryClient.invalidateQueries({ queryKey: ['student', 'payment-config'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] })
    },
  })
}

export function useAdminPaymentStats(period: PaymentStatsPeriod = 'all_time') {
  return useQuery({
    queryKey: adminKeys.paymentStats(period),
    queryFn: async (): Promise<PaymentStats> => {
      if (USE_MOCK_DB) {
        await delay()
        const paid = mockPayments.filter((p) => p.status === 'PAID')
        const pending = mockPayments.filter((p) => p.status === 'PENDING')
        const failed = mockPayments.filter((p) => p.status === 'FAILED')
        const revenueAmount = paid.reduce((acc, p) => acc + p.amount, 0)
        const outstandingAmount = pending.reduce((acc, p) => acc + p.amount, 0)
        return {
          totalTransactions: mockPayments.length,
          paidCount: paid.length,
          pendingCount: pending.length,
          failedCount: failed.length,
          paidRate: mockPayments.length
            ? Math.round((paid.length / mockPayments.length) * 100)
            : 0,
          revenueAmount,
          revenueCurrency: mockPaymentConfig.currency,
          revenuePaidCount: paid.length,
          averagePaymentAmount: paid.length ? revenueAmount / paid.length : null,
          outstandingAmount,
          outstandingCount: pending.length,
          growthPercent: period === 'all_time' ? null : 12.5,
          configuredFee: {
            enabled: mockPaymentConfig.enabled,
            amount: mockPaymentConfig.amount,
            currency: mockPaymentConfig.currency,
          },
          timeseries: [
            {
              period: '2026-12',
              revenue: revenueAmount,
              paidCount: paid.length,
              transactions: mockPayments.length,
            },
          ],
          generatedAt: new Date().toISOString(),
        }
      }

      const raw = await apiClient.get<unknown>('/payments/stats', {
        params: { period },
      })
      return normalizePaymentStats(raw)
    },
  })
}

export function useAdminPayments(params: AdminPaymentsParams = {}) {
  const page = params.page ?? 1
  const limit = params.limit ?? 20
  const search = params.search?.trim() || undefined
  const status =
    params.status && params.status !== 'ALL' ? params.status : undefined

  return useQuery({
    queryKey: adminKeys.payments({ page, limit, search, status }),
    queryFn: async (): Promise<PaginatedResult<StudentPayment>> => {
      if (USE_MOCK_DB) {
        await delay()
        let filtered = [...mockPayments]
        if (status) {
          filtered = filtered.filter(
            (p) => p.status.toUpperCase() === status.toUpperCase(),
          )
        }
        if (search) {
          const q = search.toLowerCase()
          filtered = filtered.filter(
            (p) =>
              p.reference.toLowerCase().includes(q) ||
              (p.studentName?.toLowerCase().includes(q) ?? false) ||
              (p.studentEmail?.toLowerCase().includes(q) ?? false) ||
              (p.enquiryReference?.toLowerCase().includes(q) ?? false),
          )
        }
        const total = filtered.length
        const start = (page - 1) * limit
        return {
          items: filtered.slice(start, start + limit),
          meta: {
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          },
        }
      }

      const raw = await apiClient.getRaw<unknown>('/payments', {
        params: {
          page,
          limit,
          search,
          status,
        },
      })
      const unwrapped = unwrapEnvelope<unknown>(raw)
      const list = Array.isArray(unwrapped)
        ? unwrapped
        : isRecord(unwrapped) && Array.isArray(unwrapped.items)
          ? unwrapped.items
          : isRecord(unwrapped) && Array.isArray(unwrapped.payments)
            ? unwrapped.payments
            : []
      const items = list
        .map(normalizePaymentRecord)
        .filter((p): p is StudentPayment => p !== null)
      const meta = extractPaginationMeta(raw, page, limit, items.length)
      return { items, meta }
    },
  })
}

export function useAdminPaymentDetail(paymentId: string | null) {
  return useQuery({
    queryKey: adminKeys.paymentDetail(paymentId ?? ''),
    enabled: Boolean(paymentId),
    queryFn: async (): Promise<StudentPayment | null> => {
      if (!paymentId) return null
      if (USE_MOCK_DB) {
        await delay(120)
        return mockPayments.find((p) => p.id === paymentId) ?? null
      }
      const raw = await apiClient.get<unknown>(
        `/payments/${encodeURIComponent(paymentId)}`,
      )
      const candidate =
        isRecord(raw) && isRecord(raw.payment) ? raw.payment : raw
      return normalizePaymentRecord(candidate)
    },
  })
}

export function useDownloadPaymentReceipt() {
  return useMutation({
    mutationFn: async ({
      paymentId,
      reference,
    }: {
      paymentId: string
      reference?: string | null
    }): Promise<ReceiptDownloadResult> => {
      if (USE_MOCK_DB) {
        await delay(200)
        const filename = `feshia-receipt-${reference || paymentId}.pdf`
        await Share.share({
          title: filename,
          message: `FESHIA Payment Receipt (${reference || paymentId})`,
        }).catch(() => undefined)
        return {
          filename,
          contentType: 'application/pdf',
          size: 1024,
          downloaded: true,
        }
      }

      const { blob, contentType, filename: serverFilename } =
        await apiClient.getBlob(
          `/payments/${encodeURIComponent(paymentId)}/receipt`,
        )

      const isHtml = (contentType ?? '').toLowerCase().includes('html')
      const ext = isHtml ? 'html' : 'pdf'
      const filename =
        serverFilename || `feshia-receipt-${reference || paymentId}.${ext}`

      if (
        Platform.OS === 'web' &&
        typeof document !== 'undefined' &&
        typeof URL !== 'undefined' &&
        typeof URL.createObjectURL === 'function'
      ) {
        const objectUrl = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = objectUrl
        anchor.download = filename
        document.body.appendChild(anchor)
        anchor.click()
        document.body.removeChild(anchor)
        URL.revokeObjectURL(objectUrl)
      } else {
        await Share.share({
          title: filename,
          message: `FESHIA Payment Receipt: ${filename} (${blob.size} bytes)`,
        }).catch(() => undefined)
      }

      return {
        filename,
        contentType: contentType ?? (isHtml ? 'text/html' : 'application/pdf'),
        size: blob.size,
        downloaded: true,
      }
    },
  })
}
