import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient, delay, USE_MOCK_DB } from './client'
import { db } from './mockDb'
import type {
  ActivityAttachment,
  ActivityType,
  Appointment,
  AppointmentStatus,
  BlogPost,
  Enquiry,
  EnquirySource,
  LeadActivity,
  LeadStatus,
  NotificationItem,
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
  slots: ['student', 'appointment-slots'] as const,
  blogs: (userId: string) => ['student', 'blogs', userId] as const,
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

export function useAppointmentSlots() {
  return useQuery({
    queryKey: studentKeys.slots,
    queryFn: async () => {
      await delay(120)
      const allSlots = [
        '2026-12-14T10:00:00Z',
        '2026-12-14T14:00:00Z',
        '2026-12-15T11:00:00Z',
        '2026-12-16T15:30:00Z',
        '2026-12-17T09:30:00Z',
        '2026-12-18T14:00:00Z',
      ]
      const booked = new Set(
        db.appointments.filter((a) => a.status !== 'CANCELLED').map((a) => a.scheduledAt),
      )
      return allSlots.map((iso) => ({
        iso,
        available: !booked.has(iso),
      }))
    },
  })
}

export function useStudentAppointments(userId: string) {
  return useQuery({
    queryKey: studentKeys.appointments(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      await delay()
      return db.appointments.filter((a) => a.studentId === userId)
    },
  })
}

export function useBookAppointment(userId: string, studentName: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      scheduledAt: string
      type: Appointment['type']
      notes: string
    }) => {
      await delay(220)
      const conflict = db.appointments.find(
        (a) => a.scheduledAt === payload.scheduledAt && a.status !== 'CANCELLED',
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
        notes: payload.notes,
        status: 'PENDING',
      }
      db.appointments.unshift(apt)
      return apt
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.appointments(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.slots })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
    },
  })
}

export function useCancelAppointment(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (appointmentId: string) => {
      await delay(180)
      const apt = db.appointments.find(
        (a) => a.id === appointmentId && a.studentId === userId,
      )
      if (!apt) throw new Error('Appointment not found')
      apt.status = 'CANCELLED'
      return apt
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.appointments(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.slots })
    },
  })
}

export function useStudentBlogs(userId: string) {
  return useQuery({
    queryKey: studentKeys.blogs(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      await delay()
      return db.blogs.filter((b) => b.authorId === userId)
    },
  })
}

export function useCreateStudentBlog(userId: string, authorName: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      title: string
      category: string
      excerpt: string
      content: string
      submitForReview: boolean
    }) => {
      await delay(240)
      const post: BlogPost = {
        id: `blog-${Date.now()}`,
        title: payload.title,
        slug: payload.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, ''),
        excerpt: payload.excerpt,
        content: payload.content,
        coverImage:
          'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?auto=format&fit=crop&w=1000&q=80',
        authorId: userId,
        authorName,
        authorType: 'STUDENT',
        category: payload.category,
        status: payload.submitForReview ? 'PENDING_REVIEW' : 'DRAFT',
        publishedAt: null,
      }
      db.blogs.unshift(post)
      return post
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.blogs(userId) })
      queryClient.invalidateQueries({ queryKey: ['cms', 'blogs'] })
    },
  })
}
