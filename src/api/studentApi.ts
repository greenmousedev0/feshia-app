import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient, delay, USE_MOCK_DB } from './client'
import { db } from './mockDb'
import type {
  ActivityAttachment,
  ActivityType,
  Appointment,
  AppointmentLocationType,
  AppointmentStatus,
  BlogPost,
  BlogStatus,
  Enquiry,
  EnquirySource,
  LeadActivity,
  LeadStatus,
  NotificationItem,
  PaymentConfig,
  RegistrationStatus,
  StudentPayment,
  StudentProfile,
  User,
} from './types'

export const studentKeys = {
  dashboard: (userId: string) => ['student', 'dashboard', userId] as const,
  profile: (userId: string) => ['student', 'profile', userId] as const,
  enquiries: (userId: string) => ['student', 'enquiries', userId] as const,
  enquiry: (userId: string, id: string) => ['student', 'enquiry', userId, id] as const,
  appointments: (userId: string) => ['student', 'appointments', userId] as const,
  slotsRoot: ['student', 'appointment-slots'] as const,
  slots: (date?: string) => ['student', 'appointment-slots', date ?? 'default'] as const,
  blogs: (userId: string) => ['student', 'blogs', userId] as const,
  paymentConfig: ['payments', 'config'] as const,
  payments: (userId: string) => ['student', 'payments', userId] as const,
}

export interface StudentDashboardSummary {
  totalEnquiries: number
  upcomingAppointments: number
  submittedBlogs: number
  unreadNotifications: number
}

export interface StudentDashboardData {
  summary: StudentDashboardSummary
  enquiries: Enquiry[]
  appointments: Appointment[]
  blogs: BlogPost[]
  notifications: NotificationItem[]
}

export interface StudentProfileData {
  user?: User
  profile?: StudentProfile
}

export type UpdateStudentProfileInput = Partial<
  Pick<StudentProfile, 'educationLevel' | 'studyInterest' | 'preferredDestinations'>
> & {
  name?: string
  phone?: string
}

export interface StudentApplicationProgress {
  processingStatus: string
  updatedAt: string
  ownerAdminName: string | null
  notes: string | null
  importantDates: { label: string; date: string }[]
}

export interface StudentEnquiryDetailData {
  enquiry: Enquiry
  activities: LeadActivity[]
  applicationProgress: StudentApplicationProgress | null
  payment: StudentPayment | null
}

export type RawPaymentRecord = Record<string, unknown>

export interface PostFollowUpInput {
  message: string
  attachments?: ActivityAttachment[]
}

type RawRecord = Record<string, unknown>

const APPLICATION_STATUS_LABELS: Record<string, string> = {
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

const LEAD_STATUS_STUDENT_LABELS: Record<string, string> = {
  NEW: 'Received — Pending Advisor Review',
  CONTACTED: 'Advisor Contacted',
  FOLLOW_UP: 'Follow-up Active',
  QUALIFIED: 'Qualified for Application Support',
  TRANSFERRED: 'In Application Review',
  UNQUALIFIED: 'Not Proceeding',
  CLOSED: 'Closed',
}

const PAID_PAYMENT_STATUSES = new Set([
  'PAID',
  'SUCCESS',
  'SUCCEEDED',
  'COMPLETED',
  'VERIFIED',
])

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

export function isPaymentPaid(status?: string | null): boolean {
  if (!status) return false
  return PAID_PAYMENT_STATUSES.has(status.trim().toUpperCase())
}

export function mapApplicationStatusToLabel(codeOrLabel: string): string {
  const trimmed = codeOrLabel.trim()
  const upper = trimmed.toUpperCase()
  return APPLICATION_STATUS_LABELS[upper] ?? trimmed
}

function normalizeImportantDates(raw: unknown): { label: string; date: string }[] {
  if (Array.isArray(raw)) {
    return raw
      .filter(isRecord)
      .map((item) => ({
        label: asString(item.label) ?? '',
        date: asString(item.date) ?? '',
      }))
      .filter((item) => item.label.length > 0 || item.date.length > 0)
  }
  if (isRecord(raw)) {
    return Object.entries(raw)
      .map(([label, date]) => ({
        label: label.trim(),
        date: asString(date) ?? String(date ?? ''),
      }))
      .filter((item) => item.label.length > 0 && item.date.length > 0)
  }
  return []
}

export function normalizeStudentApplicationProgress(
  raw: unknown,
): StudentApplicationProgress | null {
  if (!isRecord(raw)) return null
  const rawStatus = asString(raw.processingStatus) ?? asString(raw.status)
  if (!rawStatus) return null

  const ownerAdmin = isRecord(raw.ownerAdmin) ? raw.ownerAdmin : null
  // Privacy boundary: NEVER read internalNotes — only studentVisibleNote / notes
  const visibleNote = asString(raw.studentVisibleNote) ?? asString(raw.notes) ?? null

  return {
    processingStatus: mapApplicationStatusToLabel(rawStatus),
    updatedAt: asString(raw.updatedAt) ?? new Date().toISOString(),
    ownerAdminName: asString(raw.ownerAdminName) ?? asString(ownerAdmin?.name) ?? null,
    notes: visibleNote,
    importantDates: normalizeImportantDates(raw.importantDates),
  }
}

export function normalizePaymentRecord(raw: unknown): StudentPayment | null {
  if (!isRecord(raw)) return null
  const id = asString(raw.id)
  if (!id) return null

  const student = isRecord(raw.student) ? raw.student : null
  const enquiry = isRecord(raw.enquiry) ? raw.enquiry : null

  return {
    id,
    enquiryId: asString(raw.enquiryId) ?? asString(enquiry?.id) ?? null,
    enquiryReference:
      asString(raw.enquiryReference) ?? asString(enquiry?.referenceNumber) ?? null,
    studentId: asString(raw.studentId) ?? asString(student?.id) ?? null,
    studentName: asString(raw.studentName) ?? asString(student?.name) ?? null,
    studentEmail: asString(raw.studentEmail) ?? asString(student?.email) ?? null,
    amount: asNumber(raw.amount) ?? 0,
    currency: asString(raw.currency) ?? 'NGN',
    status: asString(raw.status) ?? 'PENDING',
    reference: asString(raw.reference) ?? '',
    description: asString(raw.description) ?? null,
    customMessage: asString(raw.customMessage) ?? null,
    authorizationUrl:
      asString(raw.authorizationUrl) ?? asString(raw.authorization_url) ?? null,
    accessCode: asString(raw.accessCode) ?? asString(raw.access_code) ?? null,
    channel: asString(raw.channel) ?? null,
    gatewayResponse:
      asString(raw.gatewayResponse) ?? asString(raw.gateway_response) ?? null,
    paidAt: asString(raw.paidAt) ?? asString(raw.paid_at) ?? null,
    createdAt: asString(raw.createdAt) ?? asString(raw.created_at) ?? '',
    updatedAt: asString(raw.updatedAt) ?? asString(raw.updated_at) ?? undefined,
    student: student
      ? {
          id: asString(student.id) ?? undefined,
          name: asString(student.name),
          email: asString(student.email),
        }
      : null,
    enquiry: enquiry
      ? {
          id: asString(enquiry.id) ?? undefined,
          referenceNumber: asString(enquiry.referenceNumber),
          programmeInterest: asString(enquiry.programmeInterest),
          destinationCountry: asString(enquiry.destinationCountry),
        }
      : null,
  }
}

function deriveStudentFacingStatus(
  raw: RawRecord,
  progress?: StudentApplicationProgress | null,
): string {
  if (progress?.processingStatus) {
    return progress.processingStatus
  }

  const rawProgress =
    raw.applicationProgress ?? raw.application ?? raw.applicationRecord
  const parsedProgress = normalizeStudentApplicationProgress(rawProgress)
  if (parsedProgress?.processingStatus) {
    return parsedProgress.processingStatus
  }

  const flatProcessingStatus = asString(raw.processingStatus)
  if (flatProcessingStatus) {
    return mapApplicationStatusToLabel(flatProcessingStatus)
  }

  const serverFacingStatus = asString(raw.studentFacingStatus)
  if (serverFacingStatus) {
    return serverFacingStatus
  }

  const leadStatus = asString(raw.leadStatus) ?? 'NEW'
  return LEAD_STATUS_STUDENT_LABELS[leadStatus.toUpperCase()] ?? leadStatus
}

export function normalizeStudentEnquiry(
  rawInput: unknown,
  progressOverride?: StudentApplicationProgress | null,
): Enquiry {
  const raw = isRecord(rawInput) ? rawInput : {}
  const university = isRecord(raw.university) ? raw.university : null
  const assignedRep = isRecord(raw.assignedRep) ? raw.assignedRep : null
  const payment = normalizePaymentRecord(raw.payment)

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
    message: asString(raw.message) ?? '',
    source: (asString(raw.source) ?? 'TALK_TO_CONSULTANT') as EnquirySource,
    leadStatus: (asString(raw.leadStatus) ?? 'NEW') as LeadStatus,
    studentFacingStatus: deriveStudentFacingStatus(raw, progressOverride),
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
          id: payment.id,
          status: payment.status,
          amount: payment.amount,
          currency: payment.currency,
          reference: payment.reference,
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

export function normalizeStudentActivity(rawInput: unknown): LeadActivity {
  const raw = isRecord(rawInput) ? rawInput : {}
  const admin = isRecord(raw.admin) ? raw.admin : null

  return {
    id: asString(raw.id) ?? '',
    enquiryId: asString(raw.enquiryId) ?? '',
    adminId: asString(raw.adminId) ?? asString(admin?.id) ?? null,
    adminName: asString(raw.adminName) ?? asString(admin?.name) ?? null,
    studentId: asString(raw.studentId) ?? null,
    type: (asString(raw.type) ?? 'NOTE') as ActivityType,
    notes: typeof raw.notes === 'string' ? raw.notes : (asString(raw.message) ?? ''),
    attachments: normalizeAttachments(raw.attachments),
    isInternal: Boolean(raw.isInternal),
    followUpAt: asString(raw.followUpAt) ?? null,
    createdAt: asString(raw.createdAt) ?? new Date().toISOString(),
  }
}

export function normalizeStudentActivities(rawList: unknown): LeadActivity[] {
  if (!Array.isArray(rawList)) return []
  return rawList
    .map(normalizeStudentActivity)
    // Privacy boundary: NEVER render internal activities to students
    .filter((act) => !act.isInternal)
    .sort((a, b) => {
      const ta = new Date(a.createdAt).getTime()
      const tb = new Date(b.createdAt).getTime()
      if (Number.isNaN(ta) && Number.isNaN(tb)) return 0
      if (Number.isNaN(ta)) return -1
      if (Number.isNaN(tb)) return 1
      return ta - tb
    })
}

export function normalizeStudentAppointment(rawInput: unknown): Appointment {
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

function normalizeStudentProfileRecord(
  rawInput: unknown,
  fallbackUserId = '',
): StudentProfile | undefined {
  if (!isRecord(rawInput)) return undefined
  return {
    id: asString(rawInput.id) ?? '',
    userId: asString(rawInput.userId) ?? fallbackUserId,
    educationLevel:
      typeof rawInput.educationLevel === 'string' ? rawInput.educationLevel : '',
    studyInterest:
      typeof rawInput.studyInterest === 'string' ? rawInput.studyInterest : '',
    preferredDestinations: Array.isArray(rawInput.preferredDestinations)
      ? rawInput.preferredDestinations
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
      : [],
  }
}

function normalizeStudentProfileResponse(rawInput: unknown): StudentProfileData {
  if (!isRecord(rawInput)) return {}

  if ('user' in rawInput || 'profile' in rawInput) {
    const rawUser = isRecord(rawInput.user) ? rawInput.user : undefined
    const rawProfile = isRecord(rawInput.profile) ? rawInput.profile : undefined

    if (rawUser || (!('id' in rawInput) && !('email' in rawInput))) {
      const user = rawUser ? (rawUser as unknown as User) : undefined
      const profile = normalizeStudentProfileRecord(rawProfile, user?.id)
      return { user, profile }
    }
  }

  // Flat User shape (optionally with embedded `profile`)
  if ('id' in rawInput || 'email' in rawInput) {
    const { profile: rawProfile, ...userRest } = rawInput
    const user = userRest as unknown as User
    const profile = normalizeStudentProfileRecord(rawProfile, user.id)
    return { user, profile }
  }

  return {}
}

export function useStudentDashboard(userId: string) {
  return useQuery({
    queryKey: studentKeys.dashboard(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<StudentDashboardData> => {
      if (USE_MOCK_DB) {
        await delay()
        const enquiries = db.enquiries
          .filter((e) => e.studentUserId === userId)
          .map((e) => normalizeStudentEnquiry(e))
        const appointments = db.appointments
          .filter((a) => a.studentId === userId)
          .map((a) => normalizeStudentAppointment(a))
        const blogs = db.blogs.filter((b) => b.authorId === userId)
        const notifications = db.notifications.filter(
          (n) => n.recipientRole === 'REGISTERED_STUDENT',
        )
        return {
          summary: {
            totalEnquiries: enquiries.length,
            upcomingAppointments: appointments.filter(
              (a) => a.status !== 'CANCELLED',
            ).length,
            submittedBlogs: blogs.length,
            unreadNotifications: notifications.filter((n) => !n.isRead).length,
          },
          enquiries,
          appointments,
          blogs,
          notifications,
        }
      }

      const raw = await apiClient.get<RawRecord>('/student/dashboard')
      const data = isRecord(raw) ? raw : {}
      const rawEnquiries = data.enquiries ?? data.recentEnquiries
      const rawAppointments = data.appointments ?? data.upcomingAppointments
      const rawBlogs = data.blogs ?? data.recentBlogs
      const rawNotifications = data.notifications ?? data.unreadNotifications
      const rawSummary = isRecord(data.summary) ? data.summary : {}

      const enquiries = Array.isArray(rawEnquiries)
        ? rawEnquiries.map((e) => normalizeStudentEnquiry(e))
        : []
      const appointments = Array.isArray(rawAppointments)
        ? rawAppointments.map((a) => normalizeStudentAppointment(a))
        : []
      const blogs = Array.isArray(rawBlogs) ? (rawBlogs as BlogPost[]) : []
      const notifications = Array.isArray(rawNotifications)
        ? (rawNotifications as NotificationItem[])
        : []

      const summary: StudentDashboardSummary = {
        totalEnquiries: asNumber(rawSummary.totalEnquiries) ?? enquiries.length,
        upcomingAppointments:
          asNumber(rawSummary.upcomingAppointments) ??
          appointments.filter((a) => a.status !== 'CANCELLED').length,
        submittedBlogs: asNumber(rawSummary.submittedBlogs) ?? blogs.length,
        unreadNotifications:
          asNumber(rawSummary.unreadNotifications) ??
          notifications.filter((n) => !n.isRead).length,
      }

      return {
        summary,
        enquiries,
        appointments,
        blogs,
        notifications,
      }
    },
  })
}

export function useStudentProfile(userId: string) {
  return useQuery({
    queryKey: studentKeys.profile(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<StudentProfileData> => {
      if (USE_MOCK_DB) {
        await delay()
        const user = db.users.find((u) => u.id === userId)
        const profile = db.studentProfiles.find((p) => p.userId === userId)
        return { user, profile }
      }

      const raw = await apiClient.get<unknown>('/student/profile')
      return normalizeStudentProfileResponse(raw)
    },
  })
}

export function useUpdateStudentProfile(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      payload: UpdateStudentProfileInput,
    ): Promise<StudentProfileData> => {
      if (USE_MOCK_DB) {
        await delay(200)
        const user = db.users.find((u) => u.id === userId)
        if (user) {
          if (payload.name !== undefined) user.name = payload.name
          if (payload.phone !== undefined) user.phone = payload.phone
        }
        let profile = db.studentProfiles.find((p) => p.userId === userId)
        if (!profile) {
          profile = {
            id: `prof-${Date.now()}`,
            userId,
            educationLevel: payload.educationLevel ?? '',
            studyInterest: payload.studyInterest ?? '',
            preferredDestinations: payload.preferredDestinations ?? [],
          }
          db.studentProfiles.push(profile)
        } else {
          if (payload.educationLevel !== undefined) {
            profile.educationLevel = payload.educationLevel
          }
          if (payload.studyInterest !== undefined) {
            profile.studyInterest = payload.studyInterest
          }
          if (payload.preferredDestinations !== undefined) {
            profile.preferredDestinations = payload.preferredDestinations
          }
        }
        return { user, profile }
      }

      const body: Record<string, unknown> = {}
      if (payload.educationLevel !== undefined) {
        body.educationLevel = payload.educationLevel
      }
      if (payload.studyInterest !== undefined) {
        body.studyInterest = payload.studyInterest
      }
      if (payload.preferredDestinations !== undefined) {
        body.preferredDestinations = payload.preferredDestinations
      }
      if (payload.name !== undefined) body.name = payload.name
      if (payload.phone !== undefined) body.phone = payload.phone

      const raw = await apiClient.patch<unknown>('/student/profile', body)
      return normalizeStudentProfileResponse(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.profile(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
    },
  })
}

export function useStudentEnquiries(userId: string) {
  return useQuery({
    queryKey: studentKeys.enquiries(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<Enquiry[]> => {
      if (USE_MOCK_DB) {
        await delay()
        return db.enquiries
          .filter((e) => e.studentUserId === userId)
          .map((e) => normalizeStudentEnquiry(e))
      }

      const raw = await apiClient.get<unknown>('/student/enquiries')
      const list = Array.isArray(raw)
        ? raw
        : isRecord(raw) && Array.isArray(raw.enquiries)
          ? raw.enquiries
          : isRecord(raw) && Array.isArray(raw.items)
            ? raw.items
            : []
      return list.map((item) => normalizeStudentEnquiry(item))
    },
  })
}

export function useStudentEnquiryDetail(userId: string, enquiryId: string) {
  return useQuery({
    queryKey: studentKeys.enquiry(userId, enquiryId),
    enabled: Boolean(userId && enquiryId),
    queryFn: async (): Promise<StudentEnquiryDetailData> => {
      if (USE_MOCK_DB) {
        await delay()
        const rawEnquiry = db.enquiries.find(
          (e) => e.id === enquiryId && e.studentUserId === userId,
        )
        if (!rawEnquiry) throw new Error('Enquiry not found or access denied')
        const rawApp = db.applications.find((a) => a.enquiryId === enquiryId)
        const applicationProgress = rawApp
          ? normalizeStudentApplicationProgress({
              processingStatus: rawApp.processingStatus,
              updatedAt: rawApp.updatedAt,
              ownerAdminName: rawApp.ownerAdminName,
              importantDates: rawApp.importantDates,
              studentVisibleNote: null,
            })
          : null
        const enquiry = normalizeStudentEnquiry(rawEnquiry, applicationProgress)
        const activities = normalizeStudentActivities(
          db.activities.filter((a) => a.enquiryId === enquiryId && !a.isInternal),
        )
        const payment = normalizePaymentRecord(rawEnquiry.payment)
        return { enquiry, activities, applicationProgress, payment }
      }

      const raw = await apiClient.get<unknown>(
        `/student/enquiries/${encodeURIComponent(enquiryId)}`,
      )
      const data = isRecord(raw) ? raw : {}

      const rawEnquiry = isRecord(data.enquiry) ? data.enquiry : data
      const rawProgress =
        data.applicationProgress ??
        data.application ??
        data.applicationRecord ??
        rawEnquiry.applicationProgress ??
        rawEnquiry.application ??
        rawEnquiry.applicationRecord
      const applicationProgress = normalizeStudentApplicationProgress(rawProgress)

      const enquiry = normalizeStudentEnquiry(rawEnquiry, applicationProgress)
      const rawActivities =
        data.activities ??
        data.updates ??
        rawEnquiry.activities ??
        rawEnquiry.updates ??
        []
      const activities = normalizeStudentActivities(rawActivities)
      const payment = normalizePaymentRecord(data.payment ?? rawEnquiry.payment)

      return {
        enquiry,
        activities,
        applicationProgress,
        payment,
      }
    },
  })
}

export function usePostStudentFollowUp(userId: string, enquiryId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      input: string | PostFollowUpInput,
    ): Promise<LeadActivity> => {
      const payload: PostFollowUpInput =
        typeof input === 'string' ? { message: input } : input
      const trimmedMessage = payload.message.trim()
      const attachments = payload.attachments?.filter((a) => Boolean(a.url))

      if (USE_MOCK_DB) {
        await delay(200)
        const activity: LeadActivity = {
          id: `act-${Date.now()}`,
          enquiryId,
          adminId: null,
          adminName: null,
          studentId: userId,
          type: 'STUDENT_FOLLOWUP',
          notes: trimmedMessage,
          attachments: attachments?.length ? attachments : undefined,
          isInternal: false,
          followUpAt: null,
          createdAt: new Date().toISOString(),
        }
        db.activities.push(activity)
        return activity
      }

      const body: Record<string, unknown> = {
        message: trimmedMessage,
      }
      if (attachments && attachments.length > 0) {
        body.attachments = attachments
      }

      const raw = await apiClient.post<unknown>(
        `/student/enquiries/${encodeURIComponent(enquiryId)}/follow-ups`,
        body,
      )
      return normalizeStudentActivity(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.enquiry(userId, enquiryId),
      })
      queryClient.invalidateQueries({
        queryKey: studentKeys.enquiries(userId),
      })
    },
  })
}

// ---------------------------------------------------------------------------
// Section 11: Student Appointments
// ---------------------------------------------------------------------------

export interface AppointmentSlot {
  iso: string
  available: boolean
}

export function getDefaultAppointmentSlotDate(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  return tomorrow.toISOString().slice(0, 10)
}

function normalizeSlotEntry(entry: unknown): AppointmentSlot | null {
  if (typeof entry === 'string') {
    const iso = entry.trim()
    return iso.length > 0 ? { iso, available: true } : null
  }
  if (isRecord(entry)) {
    const iso =
      asString(entry.iso) ??
      asString(entry.scheduledAt) ??
      asString(entry.startTime)
    if (!iso) return null
    const available =
      typeof entry.available === 'boolean' ? entry.available : true
    return { iso, available }
  }
  return null
}

export function normalizeAppointmentSlots(
  raw: unknown,
  targetDate?: string,
): AppointmentSlot[] {
  let rawList: unknown[] = []
  if (Array.isArray(raw)) {
    rawList = raw
  } else if (isRecord(raw)) {
    if (Array.isArray(raw.slots)) {
      rawList = raw.slots
    } else if (isRecord(raw.slotsByDate)) {
      const byDate = raw.slotsByDate
      if (targetDate && Array.isArray(byDate[targetDate])) {
        rawList = byDate[targetDate] as unknown[]
      } else {
        rawList = Object.values(byDate).flatMap((v) =>
          Array.isArray(v) ? v : [],
        )
      }
    }
  }

  return rawList
    .map(normalizeSlotEntry)
    .filter((slot): slot is AppointmentSlot => slot !== null)
}

export function useAppointmentSlots(date?: string) {
  const targetDate = date?.trim() || getDefaultAppointmentSlotDate()
  return useQuery({
    queryKey: studentKeys.slots(targetDate),
    queryFn: async (): Promise<AppointmentSlot[]> => {
      if (USE_MOCK_DB) {
        await delay(120)
        const times = ['09:30:00Z', '11:00:00Z', '14:00:00Z', '15:30:00Z']
        const allSlots = times.map((t) => `${targetDate}T${t}`)
        const booked = new Set(
          db.appointments
            .filter((a) => a.status !== 'CANCELLED')
            .map((a) => a.scheduledAt),
        )
        return allSlots.map((iso) => ({
          iso,
          available: !booked.has(iso),
        }))
      }

      const raw = await apiClient.get<unknown>('/student/appointments/slots', {
        params: { date: targetDate },
      })
      return normalizeAppointmentSlots(raw, targetDate)
    },
  })
}

export function useStudentAppointments(userId: string) {
  return useQuery({
    queryKey: studentKeys.appointments(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<Appointment[]> => {
      if (USE_MOCK_DB) {
        await delay()
        return db.appointments
          .filter((a) => a.studentId === userId)
          .map((a) => normalizeStudentAppointment(a))
      }

      const raw = await apiClient.get<unknown>('/student/appointments')
      const list = Array.isArray(raw)
        ? raw
        : isRecord(raw) && Array.isArray(raw.appointments)
          ? raw.appointments
          : isRecord(raw) && Array.isArray(raw.items)
            ? raw.items
            : []
      return list.map((item) => normalizeStudentAppointment(item))
    },
  })
}

export interface BookAppointmentInput {
  scheduledAt: string
  type: Appointment['type']
  locationType?: AppointmentLocationType
  notes?: string
}

export function useBookAppointment(userId: string, studentName: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: BookAppointmentInput): Promise<Appointment> => {
      const locationType: AppointmentLocationType =
        payload.locationType ?? 'VIRTUAL'
      const notes = (payload.notes ?? '').trim()

      if (USE_MOCK_DB) {
        await delay(220)
        const conflict = db.appointments.find(
          (a) =>
            a.scheduledAt === payload.scheduledAt && a.status !== 'CANCELLED',
        )
        if (conflict) throw new Error('This slot is no longer available.')
        const apt: Appointment = {
          id: `apt-${Date.now()}`,
          studentId: userId,
          studentName,
          adminId: null,
          adminName: null,
          scheduledAt: payload.scheduledAt,
          type: payload.type,
          locationType,
          notes,
          status: 'PENDING',
        }
        db.appointments.unshift(apt)
        return normalizeStudentAppointment(apt)
      }

      const raw = await apiClient.post<unknown>('/student/appointments', {
        scheduledAt: payload.scheduledAt,
        type: payload.type,
        locationType,
        notes,
      })
      return normalizeStudentAppointment(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.appointments(userId),
      })
      queryClient.invalidateQueries({ queryKey: studentKeys.slotsRoot })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
    },
  })
}

export function useCancelAppointment(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (appointmentId: string): Promise<Appointment> => {
      if (USE_MOCK_DB) {
        await delay(180)
        const apt = db.appointments.find(
          (a) => a.id === appointmentId && a.studentId === userId,
        )
        if (!apt) throw new Error('Appointment not found')
        apt.status = 'CANCELLED'
        return normalizeStudentAppointment(apt)
      }

      const raw = await apiClient.patch<unknown>(
        `/student/appointments/${encodeURIComponent(appointmentId)}/cancel`,
      )
      return normalizeStudentAppointment(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.appointments(userId),
      })
      queryClient.invalidateQueries({ queryKey: studentKeys.slotsRoot })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
    },
  })
}

export interface RescheduleResponseInput {
  appointmentId: string
  decision: 'ACCEPT' | 'REJECT'
  reason?: string
}

export function useRespondToReschedule(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      appointmentId,
      decision,
      reason,
    }: RescheduleResponseInput): Promise<Appointment> => {
      const trimmedReason = reason?.trim() ?? ''

      if (USE_MOCK_DB) {
        await delay(180)
        const apt = db.appointments.find(
          (a) => a.id === appointmentId && a.studentId === userId,
        )
        if (!apt) throw new Error('Appointment not found')
        apt.status = decision === 'ACCEPT' ? 'CONFIRMED' : 'CANCELLED'
        if (trimmedReason) {
          apt.rescheduleResponseNote = trimmedReason
        }
        return normalizeStudentAppointment(apt)
      }

      const body: Record<string, unknown> = { decision }
      if (trimmedReason.length > 0) {
        body.reason = trimmedReason
      }

      const raw = await apiClient.patch<unknown>(
        `/student/appointments/${encodeURIComponent(appointmentId)}/reschedule-response`,
        body,
      )
      return normalizeStudentAppointment(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.appointments(userId),
      })
      queryClient.invalidateQueries({ queryKey: studentKeys.slotsRoot })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Section 12: Student Blogs
// ---------------------------------------------------------------------------

export function normalizeBlogPost(rawInput: unknown): BlogPost {
  const raw = isRecord(rawInput) ? rawInput : {}
  const author = isRecord(raw.author) ? raw.author : null
  const images = Array.isArray(raw.images)
    ? raw.images
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    : undefined

  return {
    id: asString(raw.id) ?? '',
    title: asString(raw.title) ?? '',
    slug: asString(raw.slug) ?? '',
    content: typeof raw.content === 'string' ? raw.content : '',
    excerpt: typeof raw.excerpt === 'string' ? raw.excerpt : '',
    coverImage: asString(raw.coverImage) ?? '',
    images: images && images.length > 0 ? images : undefined,
    authorId: asString(raw.authorId) ?? asString(author?.id) ?? '',
    authorName: asString(raw.authorName) ?? asString(author?.name) ?? '',
    authorType: (asString(raw.authorType) ?? 'STUDENT') as BlogPost['authorType'],
    category: asString(raw.category) ?? 'Student Life',
    status: (asString(raw.status) ?? 'DRAFT') as BlogStatus,
    rejectionReason: asString(raw.rejectionReason) ?? null,
    publishedAt: asString(raw.publishedAt) ?? null,
  }
}

export interface CreateStudentBlogInput {
  title: string
  category: string
  excerpt: string
  content: string
  images?: string[]
  coverImage?: string
}

export interface UpdateStudentBlogInput {
  id: string
  title?: string
  category?: string
  excerpt?: string
  content?: string
  images?: string[]
  coverImage?: string
}

function sanitizeImageUrls(urls?: string[]): string[] {
  if (!Array.isArray(urls)) return []
  return urls.map((u) => u.trim()).filter((u) => u.length > 0)
}

export function useStudentBlogs(userId: string) {
  return useQuery({
    queryKey: studentKeys.blogs(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<BlogPost[]> => {
      if (USE_MOCK_DB) {
        await delay()
        return db.blogs
          .filter((b) => b.authorId === userId)
          .map((b) => normalizeBlogPost(b))
      }

      const raw = await apiClient.get<unknown>('/student/blogs')
      const list = Array.isArray(raw)
        ? raw
        : isRecord(raw) && Array.isArray(raw.blogs)
          ? raw.blogs
          : isRecord(raw) && Array.isArray(raw.items)
            ? raw.items
            : []
      return list.map((item) => normalizeBlogPost(item))
    },
  })
}

export function useCreateStudentBlog(userId: string, authorName: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateStudentBlogInput): Promise<BlogPost> => {
      const title = payload.title.trim()
      const category = payload.category.trim()
      const excerpt = payload.excerpt.trim()
      const content = payload.content.trim()
      const images = sanitizeImageUrls(payload.images)
      const coverImage = payload.coverImage?.trim() ?? ''

      if (USE_MOCK_DB) {
        await delay(240)
        const post: BlogPost = {
          id: `blog-${Date.now()}`,
          title,
          slug: title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, ''),
          excerpt,
          content,
          coverImage,
          images: images.length > 0 ? images : undefined,
          authorId: userId,
          authorName,
          authorType: 'STUDENT',
          category,
          status: 'PENDING_REVIEW',
          publishedAt: null,
        }
        db.blogs.unshift(post)
        return normalizeBlogPost(post)
      }

      const body: Record<string, unknown> = {
        title,
        content,
        excerpt,
        category,
        images,
      }
      if (coverImage.length > 0) {
        body.coverImage = coverImage
      }

      const raw = await apiClient.post<unknown>('/student/blogs', body)
      return normalizeBlogPost(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.blogs(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
      queryClient.invalidateQueries({ queryKey: ['cms', 'blogs'] })
    },
  })
}

export function useUpdateStudentBlog(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: UpdateStudentBlogInput): Promise<BlogPost> => {
      const coverImage = payload.coverImage?.trim()
      const images =
        payload.images !== undefined
          ? sanitizeImageUrls(payload.images)
          : undefined

      if (USE_MOCK_DB) {
        await delay(220)
        const existing = db.blogs.find(
          (b) => b.id === id && b.authorId === userId,
        )
        if (!existing) throw new Error('Blog post not found')
        if (payload.title !== undefined) existing.title = payload.title.trim()
        if (payload.category !== undefined) {
          existing.category = payload.category.trim()
        }
        if (payload.excerpt !== undefined) {
          existing.excerpt = payload.excerpt.trim()
        }
        if (payload.content !== undefined) {
          existing.content = payload.content.trim()
        }
        if (coverImage !== undefined) {
          existing.coverImage = coverImage
        }
        if (images !== undefined) {
          existing.images = images.length > 0 ? images : undefined
        }
        return normalizeBlogPost(existing)
      }

      const body: Record<string, unknown> = {}
      if (payload.title !== undefined) body.title = payload.title.trim()
      if (payload.category !== undefined) body.category = payload.category.trim()
      if (payload.excerpt !== undefined) body.excerpt = payload.excerpt.trim()
      if (payload.content !== undefined) body.content = payload.content.trim()
      if (images !== undefined) body.images = images
      if (coverImage && coverImage.length > 0) {
        body.coverImage = coverImage
      }

      const raw = await apiClient.patch<unknown>(
        `/student/blogs/${encodeURIComponent(id)}`,
        body,
      )
      return normalizeBlogPost(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.blogs(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
      queryClient.invalidateQueries({ queryKey: ['cms', 'blogs'] })
    },
  })
}

// ---------------------------------------------------------------------------
// Section 13: Student Payments
// ---------------------------------------------------------------------------

export interface InitializePaymentResult {
  reference: string
  authorizationUrl: string | null
  accessCode: string | null
  publicKey: string | null
}

const mockStudentPaymentsStore: StudentPayment[] = [
  {
    id: 'pay-mock-1',
    enquiryId: 'enq-1',
    enquiryReference: 'FSH-2026-1042',
    studentId: 'usr-student-1',
    studentName: 'Amara Okafor',
    studentEmail: 'amara.okafor@example.com',
    amount: 50000,
    currency: 'NGN',
    status: 'PENDING',
    reference: 'FESHIA-PAY-1042',
    description: 'FESHIA Application Processing Fee',
    customMessage: 'Please complete your application processing fee to proceed.',
    createdAt: '2026-12-10T10:00:00Z',
  },
]

export function normalizePaymentConfig(rawInput: unknown): PaymentConfig {
  const raw = isRecord(rawInput) ? rawInput : {}
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    amount: asNumber(raw.amount) ?? 0,
    currency: asString(raw.currency) ?? 'NGN',
    description:
      asString(raw.description) ?? 'FESHIA Application Processing Fee',
    publicKeyConfigured: Boolean(raw.publicKeyConfigured),
    publicKey: asString(raw.publicKey) ?? null,
  }
}

export function normalizeInitializePaymentResult(
  rawInput: unknown,
): InitializePaymentResult {
  const raw = isRecord(rawInput) ? rawInput : {}
  const nestedPayment = isRecord(raw.payment) ? raw.payment : null

  return {
    reference:
      asString(raw.reference) ?? asString(nestedPayment?.reference) ?? '',
    authorizationUrl:
      asString(raw.authorizationUrl) ??
      asString(raw.authorization_url) ??
      asString(nestedPayment?.authorizationUrl) ??
      asString(nestedPayment?.authorization_url) ??
      null,
    accessCode:
      asString(raw.accessCode) ??
      asString(raw.access_code) ??
      asString(nestedPayment?.accessCode) ??
      asString(nestedPayment?.access_code) ??
      null,
    publicKey:
      asString(raw.publicKey) ??
      asString(raw.public_key) ??
      asString(nestedPayment?.publicKey) ??
      asString(nestedPayment?.public_key) ??
      null,
  }
}

export function usePaymentConfig() {
  return useQuery({
    queryKey: studentKeys.paymentConfig,
    queryFn: async (): Promise<PaymentConfig> => {
      if (USE_MOCK_DB) {
        await delay(100)
        return {
          enabled: true,
          amount: 50000,
          currency: 'NGN',
          description: 'FESHIA Application Processing Fee',
          publicKeyConfigured: false,
          publicKey: null,
        }
      }

      const raw = await apiClient.get<unknown>('/payments/config', {
        skipAuth: true,
      })
      return normalizePaymentConfig(raw)
    },
  })
}

export function useStudentPayments(userId: string) {
  return useQuery({
    queryKey: studentKeys.payments(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<StudentPayment[]> => {
      if (USE_MOCK_DB) {
        await delay()
        return mockStudentPaymentsStore
          .filter((p) => !p.studentId || p.studentId === userId)
          .map((p) => normalizePaymentRecord(p))
          .filter((p): p is StudentPayment => p !== null)
      }

      const raw = await apiClient.get<unknown>('/student/payments')
      const list = Array.isArray(raw)
        ? raw
        : isRecord(raw) && Array.isArray(raw.items)
          ? raw.items
          : isRecord(raw) && Array.isArray(raw.payments)
            ? raw.payments
            : []
      return list
        .map((item) => normalizePaymentRecord(item))
        .filter((p): p is StudentPayment => p !== null)
    },
  })
}

export function useInitializeStudentPayment(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (paymentId: string): Promise<InitializePaymentResult> => {
      if (USE_MOCK_DB) {
        await delay(200)
        const existing = mockStudentPaymentsStore.find((p) => p.id === paymentId)
        const reference = existing?.reference || `FESHIA-MOCK-${Date.now()}`
        const accessCode = `mock_access_${Date.now()}`
        const authorizationUrl = `https://checkout.paystack.com/${accessCode}`
        if (existing) {
          existing.reference = reference
          existing.accessCode = accessCode
          existing.authorizationUrl = authorizationUrl
        }
        return {
          reference,
          authorizationUrl,
          accessCode,
          publicKey: null,
        }
      }

      const raw = await apiClient.post<unknown>(
        `/student/payments/${encodeURIComponent(paymentId)}/initialize`,
        {},
      )
      return normalizeInitializePaymentResult(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.payments(userId) })
    },
  })
}

export function useVerifyStudentPayment(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (reference: string): Promise<StudentPayment> => {
      const trimmedRef = reference.trim()
      if (!trimmedRef) {
        throw new Error('Payment reference is required for verification.')
      }

      if (USE_MOCK_DB) {
        await delay(240)
        const existing = mockStudentPaymentsStore.find(
          (p) => p.reference === trimmedRef,
        )
        if (!existing) {
          throw new Error('Payment record not found for that reference.')
        }
        existing.status = 'PAID'
        existing.paidAt = new Date().toISOString()
        existing.channel = 'card'
        existing.gatewayResponse = 'Successful'
        const normalized = normalizePaymentRecord(existing)
        if (!normalized) throw new Error('Unable to verify payment.')
        return normalized
      }

      const raw = await apiClient.get<unknown>(
        `/student/payments/verify/${encodeURIComponent(trimmedRef)}`,
      )
      const normalized = normalizePaymentRecord(raw)
      if (!normalized) {
        throw new Error('Unexpected verification response from server.')
      }
      return normalized
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.payments(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.enquiries(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
      queryClient.invalidateQueries({
        queryKey: ['student', 'enquiry', userId],
      })
    },
  })
}

export async function downloadStudentPaymentReceipt(
  paymentId: string,
  reference?: string | null,
): Promise<{ blob: Blob; contentType: string; filename: string }> {
  const safeRef = (reference?.trim() || paymentId).replace(/[^a-zA-Z0-9._-]/g, '_')

  if (USE_MOCK_DB) {
    await delay(150)
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Receipt ${safeRef}</title></head><body><h1>FESHIA Payment Receipt</h1><p>Reference: ${safeRef}</p><p>Status: PAID</p></body></html>`
    return {
      blob: new Blob([html], { type: 'text/html' }),
      contentType: 'text/html',
      filename: `feshia-receipt-${safeRef}.html`,
    }
  }

  const res = await apiClient.getBlob(
    `/student/payments/${encodeURIComponent(paymentId)}/receipt`,
  )
  const contentType = res.contentType ?? 'application/pdf'
  const isHtml = contentType.toLowerCase().includes('html')
  const ext = isHtml ? 'html' : 'pdf'
  const filename = res.filename || `feshia-receipt-${safeRef}.${ext}`
  return {
    blob: res.blob,
    contentType,
    filename,
  }
}
