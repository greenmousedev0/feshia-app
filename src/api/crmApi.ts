import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  apiClient,
  delay,
  extractPaginationMeta,
  unwrapEnvelope,
  USE_MOCK_DB,
} from './client'
import { db } from './mockDb'
import type {
  ActivityAttachment,
  ActivityType,
  Appointment,
  AppointmentAvailability,
  AppointmentStatus,
  DateAvailabilityOverride,
  EmailRecord,
  Enquiry,
  EnquirySource,
  LeadActivity,
  LeadStatus,
  PaginatedResult,
  ProspectTransfer,
  RegistrationInvitation,
  RegistrationStatus,
  User,
  UserRole,
  UserStatus,
  WeeklyAvailabilityDay,
} from './types'

export const DEFAULT_PAYMENT_REQUEST_MESSAGE =
  'Please complete your application processing fee so we can transfer your file to an Application Admin.'

export const crmKeys = {
  all: ['crm'] as const,
  stats: ['crm', 'stats'] as const,
  leads: (filters?: CrmLeadsFilters) => ['crm', 'leads', filters] as const,
  lead: (id: string) => ['crm', 'lead', id] as const,
  appAdmins: ['crm', 'app-admins'] as const,
  appointments: (filters?: CrmAppointmentsFilters) =>
    ['crm', 'appointments', filters] as const,
  availability: ['crm', 'availability'] as const,
}

export interface CrmStats {
  total: number
  newLeads: number
  contacted: number
  qualified: number
  transferred: number
  registered: number
}

export interface CrmLeadsFilters {
  search?: string
  status?: string
  source?: string
  page?: number
  limit?: number
}

export interface CrmLeadDetailData {
  lead: Enquiry
  activities: LeadActivity[]
  emails: EmailRecord[]
  invitation: RegistrationInvitation | null
  transfer: ProspectTransfer | null
}

export interface CrmAppointmentsFilters {
  page?: number
  limit?: number
  search?: string
  status?: string
}

export interface UpdateCrmAppointmentInput {
  id: string
  status?: AppointmentStatus
  scheduledAt?: string
  adminId?: string | null
  locationDetails?: string
  notes?: string
}

type RawRecord = Record<string, unknown>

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

// ---------------------------------------------------------------------------
// Lead Status & Source Mappings (crmApi.md)
// ---------------------------------------------------------------------------

const LEAD_STATUS_LABEL_TO_CODE: Record<string, string> = {
  NEW: 'NEW',
  'NEW LEAD': 'NEW',
  CONTACTED: 'CONTACTED',
  'CONTACT ATTEMPTED': 'CONTACTED',
  CONTACT_ATTEMPTED: 'CONTACTED',
  FOLLOW_UP: 'FOLLOW_UP',
  'AWAITING RESPONSE': 'FOLLOW_UP',
  AWAITING_RESPONSE: 'FOLLOW_UP',
  'FOLLOW-UP REQUIRED': 'FOLLOW_UP',
  INTERESTED: 'FOLLOW_UP',
  QUALIFIED: 'QUALIFIED',
  TRANSFERRED: 'TRANSFERRED',
  'TRANSFERRED TO APPLICATION ADMIN': 'TRANSFERRED',
  UNQUALIFIED: 'UNQUALIFIED',
  'NOT INTERESTED': 'UNQUALIFIED',
  CLOSED: 'CLOSED',
}

const LEAD_STATUS_CODE_TO_LABEL: Record<string, LeadStatus> = {
  NEW: 'New Lead',
  CONTACTED: 'Contacted',
  FOLLOW_UP: 'Follow-up Required',
  QUALIFIED: 'Qualified',
  TRANSFERRED: 'Transferred',
  UNQUALIFIED: 'Not Interested',
  CLOSED: 'Closed',
}

export function toLeadStatusCode(status: string): string {
  const trimmed = status.trim()
  const mapped = LEAD_STATUS_LABEL_TO_CODE[trimmed.toUpperCase()]
  return mapped ?? trimmed
}

export function toLeadStatusLabel(codeOrLabel: string): LeadStatus {
  const trimmed = codeOrLabel.trim()
  const upper = trimmed.toUpperCase()
  if (upper in LEAD_STATUS_CODE_TO_LABEL) {
    return LEAD_STATUS_CODE_TO_LABEL[upper]
  }
  return trimmed as LeadStatus
}

export function isLeadTransferred(status?: string | null): boolean {
  if (!status) return false
  const upper = status.trim().toUpperCase()
  return (
    upper === 'TRANSFERRED' ||
    upper === 'TRANSFERRED TO APPLICATION ADMIN'
  )
}

export function isLeadQualified(status?: string | null): boolean {
  if (!status) return false
  return status.trim().toUpperCase() === 'QUALIFIED'
}

export function mapLeadSourceFilter(source?: string): string | undefined {
  if (!source) return undefined
  const trimmed = source.trim()
  if (!trimmed || trimmed.toUpperCase() === 'ALL') return undefined
  switch (trimmed.toUpperCase()) {
    case 'UNIVERSITY_KNOW_MORE':
      return 'UNIVERSITY_PAGE'
    case 'TALK_TO_CONSULTANT':
    case 'CONTACT_US':
      return 'WEBSITE'
    default:
      return trimmed
  }
}

// ---------------------------------------------------------------------------
// Normalizers
// ---------------------------------------------------------------------------

export function normalizeCrmLead(rawInput: unknown): Enquiry {
  const raw = isRecord(rawInput) ? rawInput : {}
  const university = isRecord(raw.university) ? raw.university : null
  const assignedRep = isRecord(raw.assignedRep) ? raw.assignedRep : null
  const paymentRaw = isRecord(raw.payment) ? raw.payment : null

  const assignedRepId =
    asString(raw.assignedRepId) ?? asString(assignedRep?.id) ?? null
  const assignedRepName =
    asString(raw.assignedRepName) ?? asString(assignedRep?.name) ?? null

  const isClaimed =
    typeof raw.isClaimed === 'boolean'
      ? raw.isClaimed
      : Boolean(assignedRepId || assignedRepName)

  const rawStatus = asString(raw.leadStatus) ?? 'NEW'
  const leadStatus = toLeadStatusLabel(rawStatus)

  return {
    id: asString(raw.id) ?? '',
    referenceNumber: asString(raw.referenceNumber) ?? '',
    studentUserId: asString(raw.studentUserId) ?? null,
    fullName: asString(raw.fullName) ?? '',
    email: asString(raw.email) ?? '',
    phone: asString(raw.phone) ?? '',
    countryCode: asString(raw.countryCode) ?? '',
    destinationCountry: asString(raw.destinationCountry) ?? '',
    universityId:
      asString(raw.universityId) ?? asString(university?.id) ?? null,
    universityName:
      asString(raw.universityName) ?? asString(university?.name) ?? null,
    programmeInterest: asString(raw.programmeInterest) ?? '',
    studyLevel: asString(raw.studyLevel) ?? '',
    intake: asString(raw.intake) ?? null,
    message: typeof raw.message === 'string' ? raw.message : '',
    source: (asString(raw.source) ?? 'TALK_TO_CONSULTANT') as EnquirySource,
    leadStatus,
    studentFacingStatus: asString(raw.studentFacingStatus) ?? leadStatus,
    registrationStatus: (asString(raw.registrationStatus) ??
      'Not Invited') as RegistrationStatus,
    assignedRepId,
    assignedRepName,
    assignedRep: assignedRep
      ? {
          id: asString(assignedRep.id) ?? undefined,
          name: asString(assignedRep.name),
          email: asString(assignedRep.email),
          phone: asString(assignedRep.phone),
          role: asString(assignedRep.role),
        }
      : null,
    isClaimed,
    consentGiven: typeof raw.consentGiven === 'boolean' ? raw.consentGiven : true,
    payment: paymentRaw
      ? {
          id: asString(paymentRaw.id) ?? undefined,
          status: asString(paymentRaw.status) ?? undefined,
          amount: asNumber(paymentRaw.amount) ?? undefined,
          currency: asString(paymentRaw.currency) ?? undefined,
          reference: asString(paymentRaw.reference) ?? undefined,
        }
      : null,
    createdAt: asString(raw.createdAt) ?? new Date().toISOString(),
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

export function normalizeCrmActivity(rawInput: unknown): LeadActivity {
  const raw = isRecord(rawInput) ? rawInput : {}
  const admin = isRecord(raw.admin) ? raw.admin : null

  return {
    id: asString(raw.id) ?? '',
    enquiryId: asString(raw.enquiryId) ?? '',
    adminId: asString(raw.adminId) ?? asString(admin?.id) ?? null,
    adminName: asString(raw.adminName) ?? asString(admin?.name) ?? null,
    studentId: asString(raw.studentId) ?? null,
    type: (asString(raw.type) ?? 'NOTE') as ActivityType,
    notes:
      typeof raw.notes === 'string'
        ? raw.notes
        : (asString(raw.message) ?? ''),
    attachments: normalizeAttachments(raw.attachments),
    isInternal: Boolean(raw.isInternal),
    followUpAt: asString(raw.followUpAt) ?? null,
    createdAt: asString(raw.createdAt) ?? new Date().toISOString(),
  }
}

function normalizeEmailRecord(rawInput: unknown): EmailRecord {
  const raw = isRecord(rawInput) ? rawInput : {}
  const sender = isRecord(raw.sender) ? raw.sender : null
  const deliveryRaw = (asString(raw.deliveryStatus) ?? 'DELIVERED').toUpperCase()
  const deliveryStatus: EmailRecord['deliveryStatus'] =
    deliveryRaw === 'QUEUED' || deliveryRaw === 'FAILED'
      ? deliveryRaw
      : 'DELIVERED'

  return {
    id: asString(raw.id) ?? '',
    enquiryId: asString(raw.enquiryId) ?? '',
    senderId: asString(raw.senderId) ?? asString(sender?.id) ?? '',
    senderName:
      asString(raw.senderName) ?? asString(sender?.name) ?? 'Advisor',
    recipientEmail: asString(raw.recipientEmail) ?? '',
    subject: asString(raw.subject) ?? '',
    body: typeof raw.body === 'string' ? raw.body : '',
    deliveryStatus,
    sentAt: asString(raw.sentAt) ?? asString(raw.createdAt) ?? new Date().toISOString(),
  }
}

function normalizeInvitation(rawInput: unknown): RegistrationInvitation | null {
  if (!isRecord(rawInput)) return null
  const id = asString(rawInput.id)
  const token = asString(rawInput.token)
  if (!id && !token) return null
  const statusRaw = (asString(rawInput.status) ?? 'SENT').toUpperCase()
  const status: RegistrationInvitation['status'] =
    statusRaw === 'USED' || statusRaw === 'EXPIRED' ? statusRaw : 'SENT'

  return {
    id: id ?? '',
    enquiryId: asString(rawInput.enquiryId) ?? '',
    token: token ?? '',
    expiresAt: asString(rawInput.expiresAt) ?? new Date().toISOString(),
    usedAt: asString(rawInput.usedAt) ?? null,
    status,
    createdAt: asString(rawInput.createdAt) ?? new Date().toISOString(),
  }
}

function normalizeTransfer(rawInput: unknown): ProspectTransfer | null {
  if (!isRecord(rawInput)) return null
  const id = asString(rawInput.id)
  if (!id) return null
  const fromRep = isRecord(rawInput.fromRep) ? rawInput.fromRep : null
  const toAppAdmin = isRecord(rawInput.toAppAdmin) ? rawInput.toAppAdmin : null
  const statusRaw = (asString(rawInput.status) ?? 'PENDING').toUpperCase()
  const status: ProspectTransfer['status'] =
    statusRaw === 'ACCEPTED' || statusRaw === 'REJECTED' ? statusRaw : 'PENDING'

  return {
    id,
    enquiryId: asString(rawInput.enquiryId) ?? '',
    fromRepId: asString(rawInput.fromRepId) ?? asString(fromRep?.id) ?? '',
    fromRepName:
      asString(rawInput.fromRepName) ??
      asString(fromRep?.name) ??
      'Customer Rep',
    toAppAdminId:
      asString(rawInput.toAppAdminId) ?? asString(toAppAdmin?.id) ?? '',
    toAppAdminName:
      asString(rawInput.toAppAdminName) ??
      asString(toAppAdmin?.name) ??
      'Application Admin',
    handoverNotes:
      typeof rawInput.handoverNotes === 'string' ? rawInput.handoverNotes : '',
    status,
    acceptedAt: asString(rawInput.acceptedAt) ?? null,
    createdAt: asString(rawInput.createdAt) ?? new Date().toISOString(),
  }
}

function normalizeCrmAppointment(rawInput: unknown): Appointment {
  const raw = isRecord(rawInput) ? rawInput : {}
  const student = isRecord(raw.student) ? raw.student : null
  const admin = isRecord(raw.admin) ? raw.admin : null
  const assignedRep = isRecord(raw.assignedRep) ? raw.assignedRep : null

  return {
    id: asString(raw.id) ?? '',
    studentId: asString(raw.studentId) ?? asString(student?.id) ?? '',
    studentName: asString(raw.studentName) ?? asString(student?.name) ?? '',
    studentEmail: asString(raw.studentEmail) ?? asString(student?.email) ?? null,
    studentPhone: asString(raw.studentPhone) ?? asString(student?.phone) ?? null,
    student: student
      ? {
          id: asString(student.id) ?? undefined,
          name: asString(student.name) ?? undefined,
          email: asString(student.email) ?? undefined,
          phone: asString(student.phone) ?? undefined,
        }
      : null,
    adminId:
      asString(raw.adminId) ??
      asString(admin?.id) ??
      asString(assignedRep?.id) ??
      null,
    adminName:
      asString(raw.adminName) ??
      asString(admin?.name) ??
      asString(assignedRep?.name) ??
      null,
    admin: admin
      ? {
          id: asString(admin.id) ?? undefined,
          name: asString(admin.name) ?? undefined,
          email: asString(admin.email) ?? undefined,
        }
      : null,
    assignedRep: assignedRep
      ? {
          id: asString(assignedRep.id) ?? undefined,
          name: asString(assignedRep.name) ?? undefined,
          email: asString(assignedRep.email) ?? undefined,
          phone: asString(assignedRep.phone) ?? undefined,
          role: asString(assignedRep.role) ?? undefined,
        }
      : null,
    scheduledAt: asString(raw.scheduledAt) ?? new Date().toISOString(),
    type: asString(raw.type) ?? 'Initial Consultation',
    locationType: asString(raw.locationType) ?? null,
    locationDetails: asString(raw.locationDetails) ?? null,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    rescheduleResponseNote: asString(raw.rescheduleResponseNote) ?? null,
    status: (asString(raw.status) ?? 'PENDING') as AppointmentStatus,
    createdAt: asString(raw.createdAt) ?? undefined,
    updatedAt: asString(raw.updatedAt) ?? undefined,
  }
}

function normalizeUserRecord(rawInput: unknown): User {
  const raw = isRecord(rawInput) ? rawInput : {}
  return {
    id: asString(raw.id) ?? '',
    name: asString(raw.name) ?? '',
    email: asString(raw.email) ?? '',
    phone: asString(raw.phone) ?? undefined,
    role: (asString(raw.role) ?? 'APPLICATION_ADMIN') as UserRole,
    status: (asString(raw.status) ?? 'ACTIVE') as UserStatus,
    emailVerifiedAt: asString(raw.emailVerifiedAt) ?? null,
    mustChangePassword:
      typeof raw.mustChangePassword === 'boolean'
        ? raw.mustChangePassword
        : undefined,
    createdAt: asString(raw.createdAt) ?? undefined,
  }
}

function sortByCreatedAtAsc<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const ta = new Date(a.createdAt).getTime()
    const tb = new Date(b.createdAt).getTime()
    if (Number.isNaN(ta) && Number.isNaN(tb)) return 0
    if (Number.isNaN(ta)) return -1
    if (Number.isNaN(tb)) return 1
    return ta - tb
  })
}

function pickLatestByCreatedAt<T extends { createdAt: string }>(
  items: T[],
): T | null {
  if (items.length === 0) return null
  const sorted = [...items].sort((a, b) => {
    const ta = new Date(a.createdAt).getTime()
    const tb = new Date(b.createdAt).getTime()
    if (Number.isNaN(ta) && Number.isNaN(tb)) return 0
    if (Number.isNaN(ta)) return 1
    if (Number.isNaN(tb)) return -1
    return tb - ta
  })
  return sorted[0] ?? null
}

function normalizeStats(rawInput: unknown): CrmStats {
  const raw = isRecord(rawInput) ? rawInput : {}
  const byStatus = isRecord(raw.byStatus) ? raw.byStatus : {}

  const total =
    asNumber(raw.total) ?? asNumber(raw.totalLeads) ?? 0
  const newLeads =
    asNumber(raw.newLeads) ??
    asNumber(byStatus.NEW) ??
    asNumber(byStatus['New Lead']) ??
    0

  const contactedFallback =
    (asNumber(byStatus.CONTACTED) ?? asNumber(byStatus.Contacted) ?? 0) +
    (asNumber(byStatus.CONTACT_ATTEMPTED) ??
      asNumber(byStatus['Contact Attempted']) ??
      0) +
    (asNumber(byStatus.FOLLOW_UP) ??
      asNumber(byStatus['Follow-up Required']) ??
      0) +
    (asNumber(byStatus.AWAITING_RESPONSE) ??
      asNumber(byStatus['Awaiting Response']) ??
      0) +
    (asNumber(byStatus.Interested) ?? 0)

  const contacted = asNumber(raw.contacted) ?? contactedFallback
  const qualified =
    asNumber(raw.qualified) ??
    asNumber(byStatus.QUALIFIED) ??
    asNumber(byStatus.Qualified) ??
    0
  const transferred =
    asNumber(raw.transferred) ??
    asNumber(byStatus.TRANSFERRED) ??
    asNumber(byStatus.Transferred) ??
    asNumber(byStatus['Transferred to Application Admin']) ??
    0
  const registered =
    asNumber(raw.registered) ?? asNumber(raw.registeredStudents) ?? 0

  return { total, newLeads, contacted, qualified, transferred, registered }
}

// ---------------------------------------------------------------------------
// Mock Availability Store (for USE_MOCK_DB)
// ---------------------------------------------------------------------------

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

let mockAvailabilityState: AppointmentAvailability = {
  weeklySchedule: [
    { dayOfWeek: 0, dayName: 'Sunday', isActive: false, timeSlots: [] },
    {
      dayOfWeek: 1,
      dayName: 'Monday',
      isActive: true,
      timeSlots: ['09:00', '10:00', '11:00', '14:00', '15:00'],
    },
    {
      dayOfWeek: 2,
      dayName: 'Tuesday',
      isActive: true,
      timeSlots: ['09:00', '10:00', '11:00', '14:00', '15:00'],
    },
    {
      dayOfWeek: 3,
      dayName: 'Wednesday',
      isActive: true,
      timeSlots: ['09:00', '10:00', '11:00', '14:00', '15:00'],
    },
    {
      dayOfWeek: 4,
      dayName: 'Thursday',
      isActive: true,
      timeSlots: ['09:00', '10:00', '11:00', '14:00', '15:00'],
    },
    {
      dayOfWeek: 5,
      dayName: 'Friday',
      isActive: true,
      timeSlots: ['09:00', '10:00', '11:00', '14:00'],
    },
    { dayOfWeek: 6, dayName: 'Saturday', isActive: false, timeSlots: [] },
  ],
  dateOverrides: [],
}

function normalizeAvailability(rawInput: unknown): AppointmentAvailability {
  const raw = isRecord(rawInput) ? rawInput : {}
  const rawWeekly = Array.isArray(raw.weeklySchedule) ? raw.weeklySchedule : []
  const rawDates = Array.isArray(raw.dateOverrides) ? raw.dateOverrides : []

  const weeklySchedule: WeeklyAvailabilityDay[] = rawWeekly
    .filter(isRecord)
    .map((day) => {
      const dow = asNumber(day.dayOfWeek) ?? 0
      const slots = Array.isArray(day.timeSlots)
        ? day.timeSlots
            .map((s) => (typeof s === 'string' ? s.trim() : ''))
            .filter((s) => s.length > 0)
        : []
      return {
        dayOfWeek: dow,
        dayName: asString(day.dayName) ?? DAY_NAMES[dow] ?? `Day ${dow}`,
        isActive: Boolean(day.isActive),
        timeSlots: slots,
        updatedAt: asString(day.updatedAt) ?? null,
        isDefault:
          typeof day.isDefault === 'boolean' ? day.isDefault : undefined,
      }
    })
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek)

  const dateOverrides: DateAvailabilityOverride[] = rawDates
    .filter(isRecord)
    .map((item) => ({
      id: asString(item.id) ?? undefined,
      date: asString(item.date) ?? '',
      isClosed: Boolean(item.isClosed),
      timeSlots: Array.isArray(item.timeSlots)
        ? item.timeSlots
            .map((s) => (typeof s === 'string' ? s.trim() : ''))
            .filter((s) => s.length > 0)
        : [],
      note: asString(item.note) ?? null,
    }))
    .filter((item) => item.date.length > 0)
    .sort((a, b) => a.date.localeCompare(b.date))

  return { weeklySchedule, dateOverrides }
}

// ---------------------------------------------------------------------------
// Queries (§14, §15, §16)
// ---------------------------------------------------------------------------

export function useCrmStats() {
  return useQuery({
    queryKey: crmKeys.stats,
    queryFn: async (): Promise<CrmStats> => {
      if (USE_MOCK_DB) {
        await delay()
        const total = db.enquiries.length
        const newLeads = db.enquiries.filter(
          (e) => toLeadStatusCode(e.leadStatus) === 'NEW',
        ).length
        const contacted = db.enquiries.filter((e) => {
          const code = toLeadStatusCode(e.leadStatus)
          return code === 'CONTACTED' || code === 'FOLLOW_UP'
        }).length
        const qualified = db.enquiries.filter(
          (e) => toLeadStatusCode(e.leadStatus) === 'QUALIFIED',
        ).length
        const transferred = db.enquiries.filter((e) =>
          isLeadTransferred(e.leadStatus),
        ).length
        const registered = db.enquiries.filter(
          (e) => e.registrationStatus === 'Registered',
        ).length
        return { total, newLeads, contacted, qualified, transferred, registered }
      }

      const data = await apiClient.get<unknown>('/crm/stats')
      return normalizeStats(data)
    },
  })
}

export function useCrmLeads(filters?: CrmLeadsFilters) {
  const page = filters?.page ?? 1
  const limit = filters?.limit ?? 20
  const searchTrimmed = filters?.search?.trim() ?? ''
  const statusCode =
    filters?.status && filters.status !== 'ALL'
      ? toLeadStatusCode(filters.status)
      : undefined
  const mappedSource = mapLeadSourceFilter(filters?.source)

  return useQuery({
    queryKey: crmKeys.leads({
      search: searchTrimmed || undefined,
      status: statusCode,
      source: mappedSource,
      page,
      limit,
    }),
    queryFn: async (): Promise<PaginatedResult<Enquiry>> => {
      if (USE_MOCK_DB) {
        await delay()
        let items = db.enquiries.map((e) => normalizeCrmLead(e))
        if (statusCode) {
          items = items.filter(
            (e) => toLeadStatusCode(e.leadStatus) === statusCode,
          )
        }
        if (mappedSource) {
          items = items.filter((e) => {
            const normalizedItemSource = mapLeadSourceFilter(e.source)
            return (
              e.source === mappedSource || normalizedItemSource === mappedSource
            )
          })
        }
        if (searchTrimmed) {
          const q = searchTrimmed.toLowerCase()
          items = items.filter(
            (e) =>
              e.fullName.toLowerCase().includes(q) ||
              e.email.toLowerCase().includes(q) ||
              e.phone.includes(q) ||
              e.referenceNumber.toLowerCase().includes(q),
          )
        }
        const total = items.length
        const start = (page - 1) * limit
        const paged = items.slice(start, start + limit)
        return {
          items: paged,
          meta: {
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / Math.max(1, limit))),
          },
        }
      }

      const raw = await apiClient.getRaw<unknown>('/crm/leads', {
        params: {
          page,
          limit,
          search: searchTrimmed || undefined,
          status: statusCode,
          source: mappedSource,
        },
      })
      const unwrapped = unwrapEnvelope<unknown>(raw)
      const rawItems = Array.isArray(unwrapped)
        ? unwrapped
        : isRecord(unwrapped) && Array.isArray(unwrapped.items)
          ? unwrapped.items
          : []
      const items = rawItems.map(normalizeCrmLead)
      const meta = extractPaginationMeta(raw, page, limit, items.length)
      return { items, meta }
    },
  })
}

export function useCrmLeadDetail(id: string) {
  return useQuery({
    queryKey: crmKeys.lead(id),
    enabled: Boolean(id),
    queryFn: async (): Promise<CrmLeadDetailData> => {
      if (USE_MOCK_DB) {
        await delay()
        const rawLead = db.enquiries.find((e) => e.id === id)
        if (!rawLead) throw new Error('Lead not found')
        const lead = normalizeCrmLead(rawLead)
        const activities = sortByCreatedAtAsc(
          db.activities
            .filter((a) => a.enquiryId === id)
            .map(normalizeCrmActivity),
        )
        const emails = db.emails
          .filter((m) => m.enquiryId === id)
          .map(normalizeEmailRecord)
        const invitation = pickLatestByCreatedAt(
          db.invitations
            .filter((inv) => inv.enquiryId === id)
            .map(normalizeInvitation)
            .filter((x): x is RegistrationInvitation => x !== null),
        )
        const transfer = pickLatestByCreatedAt(
          db.transfers
            .filter((t) => t.enquiryId === id)
            .map(normalizeTransfer)
            .filter((x): x is ProspectTransfer => x !== null),
        )
        return { lead, activities, emails, invitation, transfer }
      }

      const raw = await apiClient.get<unknown>(`/crm/leads/${encodeURIComponent(id)}`)
      const record = isRecord(raw) ? raw : {}
      const leadSource = isRecord(record.lead) ? record.lead : record
      const lead = normalizeCrmLead(leadSource)

      const rawActivities = Array.isArray(record.activities)
        ? record.activities
        : []
      const activities = sortByCreatedAtAsc(
        rawActivities.map(normalizeCrmActivity),
      )

      const rawEmails = Array.isArray(record.emails) ? record.emails : []
      const emails = rawEmails.map(normalizeEmailRecord)

      const directInvitation = normalizeInvitation(record.invitation)
      const listInvitations = Array.isArray(record.invitations)
        ? record.invitations
            .map(normalizeInvitation)
            .filter((x): x is RegistrationInvitation => x !== null)
        : []
      const invitation =
        directInvitation ?? pickLatestByCreatedAt(listInvitations)

      const directTransfer = normalizeTransfer(record.transfer)
      const listTransfers = Array.isArray(record.transfers)
        ? record.transfers
            .map(normalizeTransfer)
            .filter((x): x is ProspectTransfer => x !== null)
        : []
      const transfer = directTransfer ?? pickLatestByCreatedAt(listTransfers)

      return { lead, activities, emails, invitation, transfer }
    },
  })
}

export function useApplicationAdmins() {
  return useQuery({
    queryKey: crmKeys.appAdmins,
    queryFn: async (): Promise<User[]> => {
      if (USE_MOCK_DB) {
        await delay(80)
        return db.users.filter(
          (u) => u.role === 'APPLICATION_ADMIN' && u.status === 'ACTIVE',
        )
      }

      const raw = await apiClient.get<unknown>('/crm/application-admins')
      const list = Array.isArray(raw) ? raw : []
      return list.map(normalizeUserRecord)
    },
  })
}

// ---------------------------------------------------------------------------
// Lead Mutations (§15)
// ---------------------------------------------------------------------------

export function useClaimLead(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (mockActor?: { id: string; name: string }): Promise<Enquiry> => {
      if (USE_MOCK_DB) {
        await delay(160)
        const lead = db.enquiries.find((e) => e.id === leadId)
        if (!lead) throw new Error('Lead not found')
        if (lead.assignedRepId && lead.assignedRepId !== mockActor?.id) {
          throw new Error('This lead has already been claimed by another advisor.')
        }
        lead.assignedRepId = mockActor?.id ?? 'usr-rep-1'
        lead.assignedRepName = mockActor?.name ?? 'Customer Rep'
        lead.isClaimed = true
        return normalizeCrmLead(lead)
      }

      const raw = await apiClient.post<unknown>(
        `/crm/leads/${encodeURIComponent(leadId)}/claim`,
      )
      return normalizeCrmLead(raw)
    },
    onSettled: () => {
      // crmApi.md: On error the web still invalidates the CRM cache
      queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useUpdateLeadStatus(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      leadStatus,
      adminId,
      adminName,
    }: {
      leadStatus: LeadStatus | string
      adminId?: string
      adminName?: string
    }): Promise<Enquiry> => {
      const statusCode = toLeadStatusCode(leadStatus)

      if (USE_MOCK_DB) {
        await delay(180)
        const lead = db.enquiries.find((e) => e.id === leadId)
        if (!lead) throw new Error('Lead not found')
        if (isLeadTransferred(lead.leadStatus)) {
          throw new Error('Transferred records are owned by Application Admin.')
        }
        const label = toLeadStatusLabel(statusCode)
        lead.leadStatus = label
        lead.studentFacingStatus =
          statusCode === 'QUALIFIED'
            ? 'Qualified for Application Support'
            : statusCode === 'CONTACTED'
              ? 'Advisor Contacted'
              : statusCode === 'FOLLOW_UP'
                ? 'Follow-up Active'
                : label

        db.activities.push({
          id: `act-${Date.now()}`,
          enquiryId: leadId,
          adminId: adminId ?? null,
          adminName: adminName ?? 'Advisor',
          studentId: null,
          type: 'STATUS_CHANGE',
          notes: `Status updated to ${label}`,
          isInternal: true,
          followUpAt: null,
          createdAt: new Date().toISOString(),
        })
        return normalizeCrmLead(lead)
      }

      const raw = await apiClient.patch<unknown>(
        `/crm/leads/${encodeURIComponent(leadId)}`,
        { leadStatus: statusCode },
      )
      return normalizeCrmLead(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useAddLeadActivity(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      type: ActivityType
      notes: string
      isInternal: boolean
      followUpAt?: string | null
      attachments?: ActivityAttachment[]
      adminId?: string
      adminName?: string
    }): Promise<LeadActivity> => {
      const cleanNotes = payload.notes.trim()
      const cleanAttachments =
        payload.attachments && payload.attachments.length > 0
          ? payload.attachments
          : undefined
      const cleanFollowUp = payload.followUpAt?.trim() || undefined

      if (USE_MOCK_DB) {
        await delay(180)
        const activity: LeadActivity = {
          id: `act-${Date.now()}`,
          enquiryId: leadId,
          adminId: payload.adminId ?? 'usr-rep-1',
          adminName: payload.adminName ?? 'Advisor',
          studentId: null,
          type: payload.type,
          notes: cleanNotes,
          attachments: cleanAttachments,
          isInternal: payload.isInternal,
          followUpAt: cleanFollowUp ?? null,
          createdAt: new Date().toISOString(),
        }
        db.activities.push(activity)
        return activity
      }

      const body: Record<string, unknown> = {
        type: payload.type,
        notes: cleanNotes,
        isInternal: payload.isInternal,
      }
      if (cleanFollowUp) {
        body.followUpAt = cleanFollowUp
      }
      if (cleanAttachments) {
        body.attachments = cleanAttachments
      }

      const raw = await apiClient.post<unknown>(
        `/crm/leads/${encodeURIComponent(leadId)}/activities`,
        body,
      )
      return normalizeCrmActivity(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useSendProspectEmail(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      subject: string
      body: string
      senderId?: string
      senderName?: string
    }) => {
      if (USE_MOCK_DB) {
        await delay(260)
        const lead = db.enquiries.find((e) => e.id === leadId)
        if (!lead) throw new Error('Lead not found')

        let inv = db.invitations.find(
          (i) => i.enquiryId === leadId && i.status === 'SENT',
        )
        if (!inv) {
          const token = `fsh-inv-${lead.referenceNumber.toLowerCase()}-${Math.random().toString(36).slice(2, 7)}`
          inv = {
            id: `inv-${Date.now()}`,
            enquiryId: leadId,
            token,
            expiresAt: new Date(
              Date.now() + db.settings.invitationExpiryHours * 3600 * 1000,
            ).toISOString(),
            usedAt: null,
            status: 'SENT',
            createdAt: new Date().toISOString(),
          }
          db.invitations.unshift(inv)
        }
        if (lead.registrationStatus !== 'Registered') {
          lead.registrationStatus = 'Invitation Sent'
        }

        const emailRecord: EmailRecord = {
          id: `eml-${Date.now()}`,
          enquiryId: leadId,
          senderId: payload.senderId ?? 'usr-rep-1',
          senderName: payload.senderName ?? 'Advisor',
          recipientEmail: lead.email,
          subject: payload.subject.trim(),
          body: payload.body.trim(),
          deliveryStatus: 'DELIVERED',
          sentAt: new Date().toISOString(),
        }
        db.emails.unshift(emailRecord)
        db.activities.push({
          id: `act-${Date.now()}`,
          enquiryId: leadId,
          adminId: payload.senderId ?? 'usr-rep-1',
          adminName: payload.senderName ?? 'Advisor',
          studentId: null,
          type: 'EMAIL',
          notes: `Sent branded email "${payload.subject.trim()}" with registration link.`,
          isInternal: false,
          followUpAt: null,
          createdAt: new Date().toISOString(),
        })

        return { emailRecord, invitation: inv }
      }

      const raw = await apiClient.post<unknown>(
        `/crm/leads/${encodeURIComponent(leadId)}/send-email`,
        {
          subject: payload.subject.trim(),
          body: payload.body.trim(),
          includeRegistrationLink: true,
        },
      )
      const record = isRecord(raw) ? raw : {}
      return {
        emailRecord: normalizeEmailRecord(record.email ?? record),
        invitation: normalizeInvitation(record.invitation),
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useRegenerateInvitation(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<RegistrationInvitation> => {
      if (USE_MOCK_DB) {
        await delay(180)
        const lead = db.enquiries.find((e) => e.id === leadId)
        if (!lead) throw new Error('Lead not found')
        db.invitations.forEach((i) => {
          if (i.enquiryId === leadId && i.status === 'SENT') {
            i.status = 'EXPIRED'
          }
        })
        const token = `fsh-inv-${lead.referenceNumber.toLowerCase()}-${Math.random().toString(36).slice(2, 7)}`
        const inv: RegistrationInvitation = {
          id: `inv-${Date.now()}`,
          enquiryId: leadId,
          token,
          expiresAt: new Date(
            Date.now() + db.settings.invitationExpiryHours * 3600 * 1000,
          ).toISOString(),
          usedAt: null,
          status: 'SENT',
          createdAt: new Date().toISOString(),
        }
        db.invitations.unshift(inv)
        if (lead.registrationStatus !== 'Registered') {
          lead.registrationStatus = 'Invitation Sent'
        }
        return inv
      }

      const raw = await apiClient.post<unknown>(
        `/crm/leads/${encodeURIComponent(leadId)}/invitations/regenerate`,
      )
      const normalized = normalizeInvitation(raw)
      if (!normalized) {
        throw new Error('Failed to parse regenerated invitation.')
      }
      return normalized
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useRequestLeadPayment(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (customMessage?: string) => {
      const message =
        customMessage?.trim() || DEFAULT_PAYMENT_REQUEST_MESSAGE

      if (USE_MOCK_DB) {
        await delay(200)
        const lead = db.enquiries.find((e) => e.id === leadId)
        if (!lead) throw new Error('Lead not found')
        lead.payment = {
          id: lead.payment?.id ?? `pay-${Date.now()}`,
          status: 'PENDING',
          amount: lead.payment?.amount ?? 50000,
          currency: lead.payment?.currency ?? 'NGN',
          reference:
            lead.payment?.reference ?? `FSH-PAY-${lead.referenceNumber}`,
        }
        db.activities.push({
          id: `act-${Date.now()}`,
          enquiryId: leadId,
          adminId: 'usr-rep-1',
          adminName: 'Advisor',
          studentId: null,
          type: 'NOTE',
          notes: `Payment requested: ${message}`,
          isInternal: false,
          followUpAt: null,
          createdAt: new Date().toISOString(),
        })
        return lead.payment
      }

      return apiClient.post<unknown>(
        `/crm/leads/${encodeURIComponent(leadId)}/request-payment`,
        { customMessage: message },
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.all })
      queryClient.invalidateQueries({ queryKey: ['student'] })
    },
  })
}

export function useTransferLead(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      toAppAdminId: string
      handoverNotes: string
      fromRepId?: string
      fromRepName?: string
    }): Promise<ProspectTransfer> => {
      if (USE_MOCK_DB) {
        await delay(240)
        const lead = db.enquiries.find((e) => e.id === leadId)
        if (!lead) throw new Error('Lead not found')
        if (!isLeadQualified(lead.leadStatus)) {
          throw new Error(
            'Only Qualified prospects can be transferred to Application Admin.',
          )
        }
        const targetAdmin = db.users.find((u) => u.id === payload.toAppAdminId)
        if (!targetAdmin) throw new Error('Target Application Admin not found')

        lead.leadStatus = 'Transferred'
        lead.studentFacingStatus = 'In Application Review'

        const transfer: ProspectTransfer = {
          id: `trf-${Date.now()}`,
          enquiryId: leadId,
          fromRepId: payload.fromRepId ?? 'usr-rep-1',
          fromRepName: payload.fromRepName ?? 'Customer Rep',
          toAppAdminId: targetAdmin.id,
          toAppAdminName: targetAdmin.name,
          handoverNotes: payload.handoverNotes.trim(),
          status: 'PENDING',
          acceptedAt: null,
          createdAt: new Date().toISOString(),
        }
        db.transfers.unshift(transfer)

        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: payload.fromRepId ?? 'usr-rep-1',
          actorName: payload.fromRepName ?? 'Customer Rep',
          actorRole: 'CUSTOMER_REP',
          action: 'PROSPECT_TRANSFERRED',
          entityType: 'Enquiry',
          entityId: lead.referenceNumber,
          metadata: { toAdmin: targetAdmin.name },
          createdAt: new Date().toISOString(),
        })

        return transfer
      }

      const raw = await apiClient.post<unknown>(
        `/crm/leads/${encodeURIComponent(leadId)}/transfer`,
        {
          toAppAdminId: payload.toAppAdminId,
          handoverNotes: payload.handoverNotes.trim(),
        },
      )
      const normalized = normalizeTransfer(raw)
      if (!normalized) {
        throw new Error('Transfer submitted but response could not be parsed.')
      }
      return normalized
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.all })
      queryClient.invalidateQueries({ queryKey: ['applications'] })
      queryClient.invalidateQueries({ queryKey: ['student'] })
    },
  })
}

// ---------------------------------------------------------------------------
// Appointments & Availability (§16)
// ---------------------------------------------------------------------------

export function useCrmAppointments(filters?: CrmAppointmentsFilters) {
  const page = filters?.page ?? 1
  const limit = filters?.limit ?? 20
  const searchTrimmed = filters?.search?.trim() ?? ''
  const statusFilter =
    filters?.status && filters.status !== 'ALL' ? filters.status : undefined

  return useQuery({
    queryKey: crmKeys.appointments({
      page,
      limit,
      search: searchTrimmed || undefined,
      status: statusFilter,
    }),
    queryFn: async (): Promise<PaginatedResult<Appointment>> => {
      if (USE_MOCK_DB) {
        await delay()
        let items = db.appointments.map(normalizeCrmAppointment)
        if (statusFilter) {
          items = items.filter((apt) => apt.status === statusFilter)
        }
        if (searchTrimmed) {
          const q = searchTrimmed.toLowerCase()
          items = items.filter(
            (apt) =>
              apt.studentName.toLowerCase().includes(q) ||
              (apt.studentEmail ?? '').toLowerCase().includes(q) ||
              (apt.adminName ?? '').toLowerCase().includes(q) ||
              apt.type.toLowerCase().includes(q) ||
              apt.notes.toLowerCase().includes(q),
          )
        }
        const total = items.length
        const start = (page - 1) * limit
        const paged = items.slice(start, start + limit)
        return {
          items: paged,
          meta: {
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / Math.max(1, limit))),
          },
        }
      }

      const raw = await apiClient.getRaw<unknown>('/crm/appointments', {
        params: {
          page,
          limit,
          search: searchTrimmed || undefined,
          status: statusFilter,
        },
      })
      const unwrapped = unwrapEnvelope<unknown>(raw)
      const rawItems = Array.isArray(unwrapped)
        ? unwrapped
        : isRecord(unwrapped) && Array.isArray(unwrapped.items)
          ? unwrapped.items
          : []
      const items = rawItems.map(normalizeCrmAppointment)
      const meta = extractPaginationMeta(raw, page, limit, items.length)
      return { items, meta }
    },
  })
}

export function useUpdateCrmAppointment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      input: UpdateCrmAppointmentInput,
    ): Promise<Appointment> => {
      const body: Record<string, unknown> = {}
      if (input.status !== undefined) body.status = input.status
      if (input.scheduledAt !== undefined) body.scheduledAt = input.scheduledAt
      if (input.adminId !== undefined) body.adminId = input.adminId
      if (input.locationDetails !== undefined) {
        const trimmedLoc = input.locationDetails.trim()
        if (trimmedLoc.length > 0) {
          body.locationDetails = trimmedLoc
        }
      }
      if (input.notes !== undefined) body.notes = input.notes

      if (USE_MOCK_DB) {
        await delay(180)
        const apt = db.appointments.find((a) => a.id === input.id)
        if (!apt) throw new Error('Appointment not found')
        if (input.status !== undefined) apt.status = input.status
        if (input.scheduledAt !== undefined) apt.scheduledAt = input.scheduledAt
        if (input.adminId !== undefined) {
          apt.adminId = input.adminId
          const matchedAdmin = db.users.find((u) => u.id === input.adminId)
          apt.adminName = matchedAdmin?.name ?? apt.adminName
        }
        if (input.locationDetails !== undefined) {
          const trimmedLoc = input.locationDetails.trim()
          apt.locationDetails = trimmedLoc.length > 0 ? trimmedLoc : null
        }
        if (input.notes !== undefined) apt.notes = input.notes
        apt.updatedAt = new Date().toISOString()
        return normalizeCrmAppointment(apt)
      }

      const raw = await apiClient.patch<unknown>(
        `/crm/appointments/${encodeURIComponent(input.id)}`,
        body,
      )
      return normalizeCrmAppointment(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'appointments'] })
      queryClient.invalidateQueries({ queryKey: ['student'] })
    },
  })
}

export function useCrmAvailability() {
  return useQuery({
    queryKey: crmKeys.availability,
    queryFn: async (): Promise<AppointmentAvailability> => {
      if (USE_MOCK_DB) {
        await delay(120)
        return {
          weeklySchedule: mockAvailabilityState.weeklySchedule.map((d) => ({
            ...d,
            timeSlots: [...d.timeSlots],
          })),
          dateOverrides: mockAvailabilityState.dateOverrides.map((d) => ({
            ...d,
            timeSlots: [...d.timeSlots],
          })),
        }
      }

      const raw = await apiClient.get<unknown>('/crm/appointments/availability')
      return normalizeAvailability(raw)
    },
  })
}

export function useUpdateWeeklyAvailability() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      days: { dayOfWeek: number; isActive: boolean; timeSlots: string[] }[],
    ): Promise<AppointmentAvailability> => {
      if (USE_MOCK_DB) {
        await delay(180)
        mockAvailabilityState = {
          ...mockAvailabilityState,
          weeklySchedule: days.map((d) => ({
            dayOfWeek: d.dayOfWeek,
            dayName: DAY_NAMES[d.dayOfWeek] ?? `Day ${d.dayOfWeek}`,
            isActive: d.isActive,
            timeSlots: [...d.timeSlots],
            updatedAt: new Date().toISOString(),
          })),
        }
        return mockAvailabilityState
      }

      const raw = await apiClient.put<unknown>(
        '/crm/appointments/availability/weekly',
        { days },
      )
      return normalizeAvailability(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.availability })
      queryClient.invalidateQueries({
        queryKey: ['student', 'appointment-slots'],
      })
      queryClient.invalidateQueries({ queryKey: ['student'] })
    },
  })
}

export function useUpsertDateAvailability() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      dates: {
        date: string
        isClosed: boolean
        timeSlots: string[]
        note?: string
      }[],
    ): Promise<AppointmentAvailability> => {
      if (USE_MOCK_DB) {
        await delay(180)
        const nextOverrides = [...mockAvailabilityState.dateOverrides]
        for (const entry of dates) {
          const idx = nextOverrides.findIndex((o) => o.date === entry.date)
          const item: DateAvailabilityOverride = {
            id: idx >= 0 ? nextOverrides[idx].id : `ovr-${Date.now()}`,
            date: entry.date,
            isClosed: entry.isClosed,
            timeSlots: entry.isClosed ? [] : [...entry.timeSlots],
            note: entry.note?.trim() || null,
          }
          if (idx >= 0) {
            nextOverrides[idx] = item
          } else {
            nextOverrides.push(item)
          }
        }
        nextOverrides.sort((a, b) => a.date.localeCompare(b.date))
        mockAvailabilityState = {
          ...mockAvailabilityState,
          dateOverrides: nextOverrides,
        }
        return mockAvailabilityState
      }

      const raw = await apiClient.put<unknown>(
        '/crm/appointments/availability/dates',
        { dates },
      )
      return normalizeAvailability(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.availability })
      queryClient.invalidateQueries({
        queryKey: ['student', 'appointment-slots'],
      })
      queryClient.invalidateQueries({ queryKey: ['student'] })
    },
  })
}

export function useDeleteDateAvailability() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (date: string): Promise<void> => {
      if (USE_MOCK_DB) {
        await delay(140)
        mockAvailabilityState = {
          ...mockAvailabilityState,
          dateOverrides: mockAvailabilityState.dateOverrides.filter(
            (o) => o.date !== date,
          ),
        }
        return
      }

      await apiClient.delete<unknown>(
        `/crm/appointments/availability/dates/${encodeURIComponent(date)}`,
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.availability })
      queryClient.invalidateQueries({
        queryKey: ['student', 'appointment-slots'],
      })
      queryClient.invalidateQueries({ queryKey: ['student'] })
    },
  })
}
