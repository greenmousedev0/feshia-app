import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Platform, Share } from 'react-native'
import {
  apiClient,
  extractPaginationMeta,
  unwrapEnvelope,
} from './client'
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
    }: {
      userId: string
      status?: UserStatus
      actorId?: string
      actorName?: string
    }): Promise<User> => {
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
    }: {
      userId: string
      actorId?: string
      actorName?: string
    }): Promise<void> => {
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
      const raw = await apiClient.post<unknown>(
        `/admin/users/${encodeURIComponent(userId)}/resend-verification`,
      )
      const r = isRecord(raw) ? raw : {}
      return {
        message: asString(r.message) ?? 'Verification email resent.',
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users })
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
