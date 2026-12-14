import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  USE_MOCK_DB,
  apiClient,
  delay,
  extractPaginationMeta,
  unwrapEnvelope,
} from './client'
import { db } from './mockDb'
import type {
  ActivityAttachment,
  ActivityType,
  ApplicationProcessingStatus,
  ApplicationRecord,
  Enquiry,
  EnquirySource,
  LeadActivity,
  LeadStatus,
  PaginationMeta,
  ProspectTransfer,
  RegistrationStatus,
} from './types'

type RawRecord = Record<string, unknown>

export interface ApplicationStats {
  pendingHandovers: number
  acceptedHandovers: number
  activeProcessing: number
  completed: number
}

export interface PendingHandoverItem {
  transfer: ProspectTransfer
  enquiry: Enquiry
}

export interface ApplicationListItem {
  application: ApplicationRecord
  enquiry: Enquiry
}

export interface ApplicationsListResult {
  pendingTransfers: PendingHandoverItem[]
  records: ApplicationListItem[]
  meta: PaginationMeta
}

export interface ApplicationDetailData {
  application: ApplicationRecord
  enquiry: Enquiry
  transfer: ProspectTransfer | null
  activities: LeadActivity[]
}

export const applicationsKeys = {
  all: ['applications'] as const,
  stats: ['applications', 'stats'] as const,
  list: (filters?: {
    status?: string
    search?: string
    page?: number
    limit?: number
  }) => ['applications', 'list', filters] as const,
  detail: (id: string) => ['applications', 'detail', id] as const,
}

// ---------------------------------------------------------------------------
// 13-Stage Code <-> Label Mapping
// ---------------------------------------------------------------------------

const APPLICATION_CODE_TO_LABEL: Record<string, ApplicationProcessingStatus> = {
  HANDOVER_ACCEPTED: 'Handover Accepted',
  INITIAL_CONSULTATION: 'Initial Consultation',
  DOCUMENTS_REQUESTED: 'Documents Requested',
  DOCUMENTS_RECEIVED: 'Documents Received',
  APPLICATION_PREPARATION: 'Application Preparation',
  APPLICATION_SUBMITTED: 'Application Submitted',
  AWAITING_UNIVERSITY_DECISION: 'Awaiting University Decision',
  OFFER_RECEIVED: 'Offer Received',
  ADDITIONAL_REQUIREMENTS_PENDING: 'Additional Requirements Pending',
  VISA_GUIDANCE: 'Visa Guidance',
  ADMISSION_COMPLETED: 'Admission Completed',
  NOT_PROCEEDING: 'Not Proceeding',
  CLOSED: 'Closed',
}

const APPLICATION_LABEL_TO_CODE: Record<string, string> = Object.entries(
  APPLICATION_CODE_TO_LABEL,
).reduce<Record<string, string>>((acc, [code, label]) => {
  acc[label] = code
  acc[label.toLowerCase()] = code
  return acc
}, {})

export function mapApplicationStatusToLabel(
  status: string,
): ApplicationProcessingStatus {
  const trimmed = status.trim()
  if (!trimmed) return 'Handover Accepted'
  const upper = trimmed.toUpperCase()
  if (APPLICATION_CODE_TO_LABEL[upper]) {
    return APPLICATION_CODE_TO_LABEL[upper]
  }
  const matchedCode = APPLICATION_LABEL_TO_CODE[trimmed.toLowerCase()]
  if (matchedCode && APPLICATION_CODE_TO_LABEL[matchedCode]) {
    return APPLICATION_CODE_TO_LABEL[matchedCode]
  }
  return trimmed as ApplicationProcessingStatus
}

export function mapApplicationStatusToCode(status: string): string {
  const trimmed = status.trim()
  if (!trimmed) return trimmed
  const fromLabel =
    APPLICATION_LABEL_TO_CODE[trimmed] ??
    APPLICATION_LABEL_TO_CODE[trimmed.toLowerCase()]
  if (fromLabel) return fromLabel
  const upper = trimmed.toUpperCase()
  if (APPLICATION_CODE_TO_LABEL[upper]) return upper
  return trimmed
}

// ---------------------------------------------------------------------------
// Normalization Helpers
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is RawRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function asString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function extractArray(raw: unknown, keys: string[]): unknown[] {
  if (Array.isArray(raw)) return raw
  if (isRecord(raw)) {
    for (const key of keys) {
      if (Array.isArray(raw[key])) {
        return raw[key] as unknown[]
      }
    }
  }
  return []
}

export function normalizeImportantDates(
  rawInput: unknown,
): { label: string; date: string }[] {
  if (Array.isArray(rawInput)) {
    return rawInput
      .filter(isRecord)
      .map((item) => ({
        label:
          asString(item.label) ??
          asString(item.title) ??
          asString(item.name) ??
          '',
        date: asString(item.date) ?? asString(item.value) ?? '',
      }))
      .filter((item) => item.label.length > 0 || item.date.length > 0)
  }

  if (isRecord(rawInput)) {
    return Object.entries(rawInput)
      .filter(
        ([label, date]) =>
          label.trim().length > 0 &&
          typeof date === 'string' &&
          date.trim().length > 0,
      )
      .map(([label, date]) => ({
        label: label.trim(),
        date: String(date).trim(),
      }))
  }

  return []
}

function normalizeTransfer(rawInput: unknown): ProspectTransfer {
  const raw = isRecord(rawInput) ? rawInput : {}
  const fromRep = isRecord(raw.fromRep) ? raw.fromRep : null
  const toAppAdmin = isRecord(raw.toAppAdmin) ? raw.toAppAdmin : null
  const enquiry = isRecord(raw.enquiry) ? raw.enquiry : null

  const rawStatus = (asString(raw.status) ?? 'PENDING').toUpperCase()
  const status: ProspectTransfer['status'] =
    rawStatus === 'ACCEPTED' || rawStatus === 'REJECTED' ? rawStatus : 'PENDING'

  return {
    id: asString(raw.id) ?? '',
    enquiryId: asString(raw.enquiryId) ?? asString(enquiry?.id) ?? '',
    fromRepId: asString(raw.fromRepId) ?? asString(fromRep?.id) ?? '',
    fromRepName:
      asString(raw.fromRepName) ??
      asString(fromRep?.name) ??
      'Customer Rep',
    toAppAdminId: asString(raw.toAppAdminId) ?? asString(toAppAdmin?.id) ?? '',
    toAppAdminName:
      asString(raw.toAppAdminName) ??
      asString(toAppAdmin?.name) ??
      'Application Admin',
    handoverNotes: typeof raw.handoverNotes === 'string' ? raw.handoverNotes : '',
    status,
    acceptedAt: asString(raw.acceptedAt) ?? null,
    createdAt: asString(raw.createdAt) ?? new Date().toISOString(),
  }
}

function normalizeEnquiry(rawInput: unknown): Enquiry {
  const raw = isRecord(rawInput) ? rawInput : {}
  const university = isRecord(raw.university) ? raw.university : null
  const assignedRep = isRecord(raw.assignedRep) ? raw.assignedRep : null
  const payment = isRecord(raw.payment) ? raw.payment : null

  return {
    id: asString(raw.id) ?? '',
    referenceNumber: asString(raw.referenceNumber) ?? '',
    studentUserId: asString(raw.studentUserId) ?? null,
    fullName: asString(raw.fullName) ?? '',
    email: asString(raw.email) ?? '',
    phone: asString(raw.phone) ?? '',
    countryCode: asString(raw.countryCode) ?? '',
    destinationCountry: asString(raw.destinationCountry) ?? '',
    universityId: asString(raw.universityId) ?? asString(university?.id) ?? null,
    universityName:
      asString(raw.universityName) ?? asString(university?.name) ?? null,
    programmeInterest: asString(raw.programmeInterest) ?? '',
    studyLevel: asString(raw.studyLevel) ?? '',
    intake: asString(raw.intake) ?? null,
    message: typeof raw.message === 'string' ? raw.message : '',
    source: (asString(raw.source) ?? 'TALK_TO_CONSULTANT') as EnquirySource,
    leadStatus: (asString(raw.leadStatus) ?? 'Transferred') as LeadStatus,
    studentFacingStatus: asString(raw.studentFacingStatus) ?? '',
    registrationStatus: (asString(raw.registrationStatus) ??
      'Registered') as RegistrationStatus,
    assignedRepId:
      asString(raw.assignedRepId) ?? asString(assignedRep?.id) ?? null,
    assignedRepName:
      asString(raw.assignedRepName) ?? asString(assignedRep?.name) ?? null,
    assignedRep: assignedRep
      ? {
          id: asString(assignedRep.id) ?? undefined,
          name: asString(assignedRep.name),
          email: asString(assignedRep.email),
          phone: asString(assignedRep.phone),
          role: asString(assignedRep.role),
        }
      : null,
    isClaimed: typeof raw.isClaimed === 'boolean' ? raw.isClaimed : undefined,
    consentGiven: typeof raw.consentGiven === 'boolean' ? raw.consentGiven : true,
    payment: payment
      ? {
          id: asString(payment.id) ?? undefined,
          status: asString(payment.status) ?? undefined,
          amount: asNumber(payment.amount) ?? undefined,
          currency: asString(payment.currency) ?? undefined,
          reference: asString(payment.reference) ?? undefined,
        }
      : null,
    createdAt: asString(raw.createdAt) ?? new Date().toISOString(),
  }
}

export function normalizeApplicationRecord(
  rawInput: unknown,
): ApplicationRecord {
  const raw = isRecord(rawInput) ? rawInput : {}
  const ownerAdmin = isRecord(raw.ownerAdmin) ? raw.ownerAdmin : null
  const enquiry = isRecord(raw.enquiry) ? raw.enquiry : null

  return {
    id: asString(raw.id) ?? '',
    enquiryId: asString(raw.enquiryId) ?? asString(enquiry?.id) ?? '',
    ownerAdminId:
      asString(raw.ownerAdminId) ?? asString(ownerAdmin?.id) ?? '',
    ownerAdminName:
      asString(raw.ownerAdminName) ??
      asString(ownerAdmin?.name) ??
      'Assigned Officer',
    processingStatus: mapApplicationStatusToLabel(
      asString(raw.processingStatus) ?? 'HANDOVER_ACCEPTED',
    ),
    importantDates: normalizeImportantDates(raw.importantDates),
    internalNotes: typeof raw.internalNotes === 'string' ? raw.internalNotes : '',
    updatedAt:
      asString(raw.updatedAt) ??
      asString(raw.createdAt) ??
      new Date().toISOString(),
  }
}

function normalizeAttachments(raw: unknown): ActivityAttachment[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const normalized = raw
    .filter(isRecord)
    .map((item): ActivityAttachment | null => {
      const url = asString(item.url)
      if (!url) return null
      return {
        url,
        name: asString(item.name) ?? 'Attachment',
        mimeType: asString(item.mimeType) ?? undefined,
        size: asNumber(item.size) ?? undefined,
      }
    })
    .filter((item): item is ActivityAttachment => item !== null)
  return normalized.length > 0 ? normalized : undefined
}

function normalizeActivity(rawInput: unknown): LeadActivity {
  const raw = isRecord(rawInput) ? rawInput : {}
  const admin = isRecord(raw.admin) ? raw.admin : null
  const adminId = asString(raw.adminId) ?? asString(admin?.id) ?? null
  const adminName =
    asString(raw.adminName) ??
    asString(admin?.name) ??
    (adminId ? 'FESHIA Advisor' : null)

  return {
    id: asString(raw.id) ?? '',
    enquiryId: asString(raw.enquiryId) ?? '',
    adminId,
    adminName,
    studentId: asString(raw.studentId) ?? null,
    type: (asString(raw.type) ?? 'NOTE') as ActivityType,
    notes: typeof raw.notes === 'string' ? raw.notes : (asString(raw.message) ?? ''),
    attachments: normalizeAttachments(raw.attachments),
    isInternal: Boolean(raw.isInternal),
    followUpAt: asString(raw.followUpAt) ?? null,
    createdAt: asString(raw.createdAt) ?? new Date().toISOString(),
  }
}

function getStatusCount(
  byStatus: RawRecord,
  code: string,
  label: string,
): number {
  return asNumber(byStatus[code]) ?? asNumber(byStatus[label]) ?? 0
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function useApplicationsStats() {
  return useQuery({
    queryKey: applicationsKeys.stats,
    queryFn: async (): Promise<ApplicationStats> => {
      if (USE_MOCK_DB) {
        await delay()
        const pendingHandovers = db.transfers.filter(
          (t) => t.status === 'PENDING',
        ).length
        const acceptedHandovers = db.transfers.filter(
          (t) => t.status === 'ACCEPTED',
        ).length
        const activeProcessing = db.applications.filter(
          (a) =>
            !['Admission Completed', 'Not Proceeding', 'Closed'].includes(
              a.processingStatus,
            ),
        ).length
        const completed = db.applications.filter(
          (a) => a.processingStatus === 'Admission Completed',
        ).length
        return { pendingHandovers, acceptedHandovers, activeProcessing, completed }
      }

      const raw = await apiClient.get<unknown>('/applications/stats')
      const data = isRecord(raw) ? raw : {}
      const byStatus = isRecord(data.byStatus) ? data.byStatus : {}

      const pendingHandovers = asNumber(data.pendingHandovers) ?? 0
      const totalApplications = asNumber(data.totalApplications)
      const acceptedHandovers =
        asNumber(data.acceptedHandovers) ?? totalApplications ?? 0
      const completed =
        asNumber(data.completed) ??
        getStatusCount(byStatus, 'ADMISSION_COMPLETED', 'Admission Completed')
      const closed =
        getStatusCount(byStatus, 'CLOSED', 'Closed') +
        getStatusCount(byStatus, 'NOT_PROCEEDING', 'Not Proceeding')
      const total = totalApplications ?? acceptedHandovers
      const activeProcessing =
        asNumber(data.activeProcessing) ?? Math.max(0, total - completed - closed)

      return {
        pendingHandovers,
        acceptedHandovers,
        activeProcessing,
        completed,
      }
    },
  })
}

export function useApplicationsList(filters?: {
  status?: string
  search?: string
  page?: number
  limit?: number
}) {
  return useQuery({
    queryKey: applicationsKeys.list(filters),
    queryFn: async (): Promise<ApplicationsListResult> => {
      const page = filters?.page ?? 1
      const limit = filters?.limit ?? 20

      if (USE_MOCK_DB) {
        await delay()
        const pendingTransfers = db.transfers
          .filter((t) => t.status === 'PENDING')
          .map((t) => ({
            transfer: t,
            enquiry: db.enquiries.find((e) => e.id === t.enquiryId)!,
          }))
          .filter((item) => Boolean(item.enquiry))

        let records = db.applications
          .map((app) => ({
            application: app,
            enquiry: db.enquiries.find((e) => e.id === app.enquiryId)!,
          }))
          .filter((item) => Boolean(item.enquiry))

        if (filters?.status && filters.status !== 'ALL') {
          records = records.filter(
            (r) => r.application.processingStatus === filters.status,
          )
        }
        if (filters?.search?.trim()) {
          const q = filters.search.toLowerCase()
          records = records.filter(
            (r) =>
              r.enquiry.fullName.toLowerCase().includes(q) ||
              r.enquiry.referenceNumber.toLowerCase().includes(q) ||
              (r.enquiry.universityName ?? '').toLowerCase().includes(q),
          )
        }

        const total = records.length
        const start = (page - 1) * limit
        const paged = records.slice(start, start + limit)
        return {
          pendingTransfers,
          records: paged,
          meta: {
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / Math.max(1, limit))),
          },
        }
      }

      const statusCode =
        filters?.status && filters.status !== 'ALL'
          ? mapApplicationStatusToCode(filters.status)
          : undefined
      const searchTrimmed = filters?.search?.trim() || undefined

      const [pendingRaw, appsRaw] = await Promise.all([
        apiClient.get<unknown>('/applications', {
          params: { pendingHandovers: true },
        }),
        apiClient.getRaw<unknown>('/applications', {
          params: {
            status: statusCode,
            search: searchTrimmed,
            page,
            limit,
          },
        }),
      ])

      const pendingItems = extractArray(pendingRaw, [
        'items',
        'transfers',
        'records',
        'applications',
        'data',
      ])
      const pendingTransfers: PendingHandoverItem[] = pendingItems
        .map((item): PendingHandoverItem | null => {
          if (!isRecord(item)) return null
          const rawTransfer = isRecord(item.transfer) ? item.transfer : item
          const rawEnquiry = isRecord(item.enquiry)
            ? item.enquiry
            : isRecord(rawTransfer.enquiry)
              ? rawTransfer.enquiry
              : null
          if (!rawEnquiry) return null
          return {
            transfer: normalizeTransfer(rawTransfer),
            enquiry: normalizeEnquiry(rawEnquiry),
          }
        })
        .filter((item): item is PendingHandoverItem => item !== null)

      const unwrappedApps = unwrapEnvelope<unknown>(appsRaw)
      const appItems = extractArray(unwrappedApps, [
        'items',
        'records',
        'applications',
        'data',
      ])
      const records: ApplicationListItem[] = appItems
        .map((item): ApplicationListItem | null => {
          if (!isRecord(item)) return null
          const rawApp = isRecord(item.application) ? item.application : item
          const rawEnquiry = isRecord(item.enquiry)
            ? item.enquiry
            : isRecord(rawApp.enquiry)
              ? rawApp.enquiry
              : null
          if (!rawEnquiry) return null
          return {
            application: normalizeApplicationRecord(rawApp),
            enquiry: normalizeEnquiry(rawEnquiry),
          }
        })
        .filter((item): item is ApplicationListItem => item !== null)

      const meta = extractPaginationMeta(appsRaw, page, limit, records.length)

      return { pendingTransfers, records, meta }
    },
  })
}

export function useApplicationDetail(applicationId: string) {
  return useQuery({
    queryKey: applicationsKeys.detail(applicationId),
    enabled: Boolean(applicationId),
    queryFn: async (): Promise<ApplicationDetailData> => {
      if (USE_MOCK_DB) {
        await delay()
        const application = db.applications.find((a) => a.id === applicationId)
        if (!application) throw new Error('Application record not found')
        const enquiry = db.enquiries.find((e) => e.id === application.enquiryId)
        if (!enquiry) throw new Error('Enquiry not found')
        const transfer =
          db.transfers.find((t) => t.enquiryId === enquiry.id) ?? null
        const activities = db.activities
          .filter((a) => a.enquiryId === enquiry.id)
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          )
        return { application, enquiry, transfer, activities }
      }

      const raw = await apiClient.get<unknown>(
        `/applications/${encodeURIComponent(applicationId)}`,
      )
      const rawObj = isRecord(raw) ? raw : {}
      const rawApp = isRecord(rawObj.application)
        ? rawObj.application
        : asString(rawObj.id)
          ? rawObj
          : null
      if (!rawApp) {
        throw new Error('Application record not found')
      }

      const rawEnquiry = isRecord(rawObj.enquiry)
        ? rawObj.enquiry
        : isRecord(rawApp.enquiry)
          ? rawApp.enquiry
          : null
      if (!rawEnquiry) {
        throw new Error('Enquiry not found')
      }

      let rawTransfer: unknown = null
      if (isRecord(rawObj.transfer)) {
        rawTransfer = rawObj.transfer
      } else if (isRecord(rawApp.transfer)) {
        rawTransfer = rawApp.transfer
      } else {
        const rawTransfers = Array.isArray(rawObj.transfers)
          ? rawObj.transfers
          : Array.isArray(rawApp.transfers)
            ? rawApp.transfers
            : []
        const accepted = rawTransfers.find(
          (t) =>
            isRecord(t) && String(t.status ?? '').toUpperCase() === 'ACCEPTED',
        )
        rawTransfer = accepted ?? rawTransfers.find(isRecord) ?? null
      }

      const rawActivities = Array.isArray(rawObj.activities)
        ? rawObj.activities
        : Array.isArray(rawApp.activities)
          ? rawApp.activities
          : []

      const activities = rawActivities
        .map(normalizeActivity)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )

      return {
        application: normalizeApplicationRecord(rawApp),
        enquiry: normalizeEnquiry(rawEnquiry),
        transfer: rawTransfer ? normalizeTransfer(rawTransfer) : null,
        activities,
      }
    },
  })
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export function useAcceptHandover() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      transferId,
      adminId,
      adminName,
    }: {
      transferId: string
      adminId?: string
      adminName?: string
    }) => {
      if (USE_MOCK_DB) {
        await delay(240)
        const transfer = db.transfers.find((t) => t.id === transferId)
        if (!transfer) throw new Error('Handover not found')
        transfer.status = 'ACCEPTED'
        transfer.acceptedAt = new Date().toISOString()

        const appRecord: ApplicationRecord = {
          id: `app-${Date.now()}`,
          enquiryId: transfer.enquiryId,
          ownerAdminId: adminId ?? 'app-admin-1',
          ownerAdminName: adminName ?? 'Application Admin',
          processingStatus: 'Handover Accepted',
          importantDates: [],
          internalNotes: transfer.handoverNotes,
          updatedAt: new Date().toISOString(),
        }
        db.applications.unshift(appRecord)

        const enquiry = db.enquiries.find((e) => e.id === transfer.enquiryId)
        if (enquiry) {
          enquiry.studentFacingStatus = 'In Application Review'
        }

        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: adminId ?? 'app-admin-1',
          actorName: adminName ?? 'Application Admin',
          actorRole: 'APPLICATION_ADMIN',
          action: 'HANDOVER_ACCEPTED',
          entityType: 'ApplicationRecord',
          entityId: enquiry?.referenceNumber ?? transfer.enquiryId,
          metadata: { fromRep: transfer.fromRepName },
          createdAt: new Date().toISOString(),
        })

        return appRecord
      }

      // Server derives accepting admin from auth token; no body sent
      return apiClient.post<unknown>(
        `/applications/handovers/${encodeURIComponent(transferId)}/accept`,
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationsKeys.all })
      queryClient.invalidateQueries({ queryKey: ['crm'] })
      queryClient.invalidateQueries({ queryKey: ['student'] })
    },
  })
}

export function useUpdateApplicationStatus(applicationId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      processingStatus: ApplicationProcessingStatus
      internalNotes?: string
      studentVisibleNote?: string
      importantDates?: Record<string, string> | { label: string; date: string }[]
      adminId?: string
      adminName?: string
    }): Promise<ApplicationRecord> => {
      if (USE_MOCK_DB) {
        await delay(200)
        const app = db.applications.find((a) => a.id === applicationId)
        if (!app) throw new Error('Application record not found')
        app.processingStatus = payload.processingStatus
        if (payload.internalNotes !== undefined) {
          app.internalNotes = payload.internalNotes.trim()
        }
        if (payload.importantDates !== undefined) {
          app.importantDates = normalizeImportantDates(payload.importantDates)
        }
        app.updatedAt = new Date().toISOString()

        const enquiry = db.enquiries.find((e) => e.id === app.enquiryId)
        if (enquiry) {
          enquiry.studentFacingStatus = payload.processingStatus
        }

        db.activities.unshift({
          id: `act-${Date.now()}`,
          enquiryId: app.enquiryId,
          adminId: payload.adminId ?? app.ownerAdminId,
          adminName: payload.adminName ?? app.ownerAdminName,
          studentId: null,
          type: 'STATUS_CHANGE',
          notes: `Application processing stage updated to "${payload.processingStatus}".`,
          isInternal: true,
          followUpAt: null,
          createdAt: new Date().toISOString(),
        })

        const visibleNote = payload.studentVisibleNote?.trim()
        if (visibleNote) {
          db.activities.unshift({
            id: `act-${Date.now() + 1}`,
            enquiryId: app.enquiryId,
            adminId: payload.adminId ?? app.ownerAdminId,
            adminName: payload.adminName ?? app.ownerAdminName,
            studentId: null,
            type: 'NOTE',
            notes: visibleNote,
            isInternal: false,
            followUpAt: null,
            createdAt: new Date().toISOString(),
          })
        }

        return app
      }

      const body: Record<string, unknown> = {
        processingStatus: mapApplicationStatusToCode(payload.processingStatus),
      }

      const trimmedInternal = payload.internalNotes?.trim()
      if (trimmedInternal) {
        body.internalNotes = trimmedInternal
      }

      const trimmedStudentNote = payload.studentVisibleNote?.trim()
      if (trimmedStudentNote) {
        body.studentVisibleNote = trimmedStudentNote
      }

      if (payload.importantDates !== undefined) {
        if (Array.isArray(payload.importantDates)) {
          const datesMap: Record<string, string> = {}
          for (const item of payload.importantDates) {
            const label = item.label.trim()
            const date = item.date.trim()
            if (label && date) {
              datesMap[label] = date
            }
          }
          body.importantDates = datesMap
        } else {
          body.importantDates = payload.importantDates
        }
      }

      const updated = await apiClient.patch<unknown>(
        `/applications/${encodeURIComponent(applicationId)}/status`,
        body,
      )
      return normalizeApplicationRecord(updated)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationsKeys.all })
      queryClient.invalidateQueries({ queryKey: ['student'] })
    },
  })
}

export function useAddApplicationActivity(
  applicationId: string,
  enquiryId: string,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      type: ActivityType
      notes: string
      isInternal: boolean
      attachments?: ActivityAttachment[]
      adminId?: string
      adminName?: string
    }): Promise<LeadActivity> => {
      if (USE_MOCK_DB) {
        await delay(180)
        const activity: LeadActivity = {
          id: `act-${Date.now()}`,
          enquiryId,
          adminId: payload.adminId ?? 'app-admin-1',
          adminName: payload.adminName ?? 'Application Admin',
          studentId: null,
          type: payload.type,
          notes: payload.notes,
          attachments:
            payload.attachments && payload.attachments.length > 0
              ? payload.attachments
              : undefined,
          isInternal: payload.isInternal,
          followUpAt: null,
          createdAt: new Date().toISOString(),
        }
        db.activities.unshift(activity)
        return activity
      }

      const body: Record<string, unknown> = {
        type: payload.type,
        notes: payload.notes,
        isInternal: payload.isInternal,
      }
      if (payload.attachments && payload.attachments.length > 0) {
        body.attachments = payload.attachments
      }

      const created = await apiClient.post<unknown>(
        `/applications/${encodeURIComponent(applicationId)}/activities`,
        body,
      )
      return normalizeActivity(created)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: applicationsKeys.detail(applicationId),
      })
      queryClient.invalidateQueries({ queryKey: ['student'] })
    },
  })
}
