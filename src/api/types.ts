export interface PaginationMeta {
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface PaginatedResult<T> {
  items: T[]
  meta: PaginationMeta
}

export type UserRole =
  | 'REGISTERED_STUDENT'
  | 'CUSTOMER_REP'
  | 'APPLICATION_ADMIN'
  | 'ARTICLE_ADMIN'
  | 'SUPER_ADMIN'

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'

export interface User {
  id: string
  name: string
  email: string
  phone?: string
  role: UserRole
  status: UserStatus
  emailVerifiedAt?: string | null
  mustChangePassword?: boolean
  createdAt?: string
}

export interface StudentProfile {
  id: string
  userId: string
  educationLevel: string
  studyInterest: string
  preferredDestinations: string[]
}

export interface StudyDestination {
  id: string
  country: string
  slug: string
  tagline: string
  description: string
  tuitionInfo: string
  costOfLiving: string
  educationStructure: string
  visaGuidance: string
  imageUrl: string
  isPublished: boolean
}

export interface UniversitySource {
  id: string
  universityId: string
  provider: 'Hipo' | 'Univs' | 'DEQAR' | 'Edlink'
  sourceUrl: string
  lastSyncedAt: string
}

export interface Programme {
  id: string
  universityId: string
  courseName: string
  subjectArea?: string | null
  level: 'Undergraduate' | 'Postgraduate' | 'PhD' | 'Foundation' | string
  duration?: string | null
  studyMode?: string | null
  requirements: string | null
  entryRequirementsUrl?: string | null
  tuition: string | null
  intakes: string | null
  source?: string | null
  verifiedAt?: string | null
}

export interface AdmissionRequirement {
  id: string
  universityId?: string
  programmeId?: string | null
  requirementType: string
  description: string
  sourceUrl?: string | null
  verifiedAt?: string | null
}

export interface Scholarship {
  id: string
  universityId?: string
  programmeId?: string | null
  name: string
  eligibility?: string | null
  value?: string | null
  currency?: string | null
  deadline?: string | null
  sourceUrl?: string | null
  verifiedAt?: string | null
}

export interface University {
  id: string
  name: string
  country: string
  city?: string | null
  stateProvince: string | null
  address?: string | null
  institutionType?: string | null
  website: string | null
  domain: string | null
  overview: string | null
  logoUrl: string | null
  isFeatured: boolean
  verificationStatus?: 'UNVERIFIED' | 'VERIFIED' | 'PUBLISHED' | string | null
  lastVerifiedAt?: string | null
  sources: UniversitySource[]
  programmes: Programme[]
  admissionRequirements?: AdmissionRequirement[]
  scholarships?: Scholarship[]
  tuitionDisclaimer?: string | null
}

export type EnquirySource =
  | 'UNIVERSITY_KNOW_MORE'
  | 'TALK_TO_CONSULTANT'
  | 'AI_SEARCH'
  | 'AI_CHATBOT'
  | 'CONTACT_US'
  | 'DESTINATION_PAGE'

export type LeadStatus =
  | 'New Lead'
  | 'Contact Attempted'
  | 'Contacted'
  | 'Awaiting Response'
  | 'Follow-up Required'
  | 'Interested'
  | 'Qualified'
  | 'Transferred'
  // Legacy alias kept for existing mockDb / CRM screens until migrated
  | 'Transferred to Application Admin'
  | 'Not Interested'
  | 'Closed'

export type RegistrationStatus =
  | 'Not Invited'
  | 'Invitation Sent'
  | 'Registered'
  | 'Invitation Expired'

export interface Enquiry {
  id: string
  referenceNumber: string
  studentUserId: string | null
  fullName: string
  email: string
  phone: string
  countryCode: string
  destinationCountry: string
  universityId: string | null
  universityName: string | null
  programmeInterest: string
  studyLevel: string
  intake: string | null
  message: string
  source: EnquirySource
  leadStatus: LeadStatus
  studentFacingStatus: string
  registrationStatus: RegistrationStatus
  assignedRepId: string | null
  assignedRepName: string | null
  assignedRep?: {
    id?: string
    name?: string | null
    email?: string | null
    phone?: string | null
    role?: string | null
  } | null
  isClaimed?: boolean
  consentGiven: boolean
  payment?: {
    id?: string
    status?: string
    amount?: number
    currency?: string
    reference?: string
  } | null
  createdAt: string
}

export type ActivityType =
  | 'CALL'
  | 'EMAIL'
  | 'MEETING'
  | 'NOTE'
  | 'STATUS_CHANGE'
  | 'STUDENT_FOLLOWUP'

export interface ActivityAttachment {
  url: string
  name: string
  mimeType?: string
  size?: number
}

export interface LeadActivity {
  id: string
  enquiryId: string
  adminId: string | null
  adminName: string | null
  studentId: string | null
  type: ActivityType
  notes: string
  attachments?: ActivityAttachment[]
  isInternal: boolean
  followUpAt: string | null
  createdAt: string
}

export interface EmailRecord {
  id: string
  enquiryId: string
  senderId: string
  senderName: string
  recipientEmail: string
  subject: string
  body: string
  deliveryStatus: 'QUEUED' | 'DELIVERED' | 'FAILED'
  sentAt: string
}

export interface RegistrationInvitation {
  id: string
  enquiryId: string
  token: string
  expiresAt: string
  usedAt: string | null
  status: 'SENT' | 'USED' | 'EXPIRED'
  createdAt: string
}

export interface ProspectTransfer {
  id: string
  enquiryId: string
  fromRepId: string
  fromRepName: string
  toAppAdminId: string
  toAppAdminName: string
  handoverNotes: string
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED'
  acceptedAt: string | null
  createdAt: string
}

export type ApplicationProcessingStatus =
  | 'Handover Accepted'
  | 'Initial Consultation'
  | 'Documents Requested'
  | 'Documents Received'
  | 'Application Preparation'
  | 'Application Submitted'
  | 'Awaiting University Decision'
  | 'Offer Received'
  | 'Additional Requirements Pending'
  | 'Visa Guidance'
  | 'Admission Completed'
  | 'Not Proceeding'
  | 'Closed'

export interface ApplicationRecord {
  id: string
  enquiryId: string
  ownerAdminId: string
  ownerAdminName: string
  processingStatus: ApplicationProcessingStatus
  importantDates: { label: string; date: string }[]
  internalNotes: string
  updatedAt: string
}

export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'RESCHEDULED' | 'CANCELLED'
export type AppointmentLocationType = 'VIRTUAL' | 'PHYSICAL'

export interface Appointment {
  id: string
  studentId: string
  studentName: string
  studentEmail?: string | null
  studentPhone?: string | null
  student?: {
    id?: string
    name?: string
    email?: string
    phone?: string
  } | null
  adminId: string | null
  adminName: string | null
  admin?: {
    id?: string
    name?: string
    email?: string
  } | null
  assignedRep?: {
    id?: string
    name?: string
    email?: string
    phone?: string
    role?: string
  } | null
  scheduledAt: string
  type:
    | 'Initial Consultation'
    | 'Document Review'
    | 'Visa Guidance'
    | 'University Selection'
    | string
  locationType?: AppointmentLocationType | string | null
  locationDetails?: string | null
  notes: string
  rescheduleResponseNote?: string | null
  status: AppointmentStatus
  createdAt?: string
  updatedAt?: string
}

export interface WeeklyAvailabilityDay {
  dayOfWeek: number
  dayName?: string
  isActive: boolean
  timeSlots: string[]
  updatedAt?: string | null
  isDefault?: boolean
}

export interface DateAvailabilityOverride {
  id?: string
  date: string
  isClosed: boolean
  timeSlots: string[]
  note?: string | null
}

export interface AppointmentAvailability {
  weeklySchedule: WeeklyAvailabilityDay[]
  dateOverrides: DateAvailabilityOverride[]
}

export type BlogStatus = 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'

export interface BlogPost {
  id: string
  title: string
  slug: string
  content: string
  excerpt: string
  coverImage: string
  images?: string[]
  authorId: string
  authorName: string
  authorType: 'ADMIN' | 'STUDENT'
  category: string
  status: BlogStatus
  rejectionReason?: string | null
  publishedAt: string | null
}

export interface FaqItem {
  id: string
  question: string
  answer: string
  category: 'Admissions' | 'Visas' | 'Scholarships' | 'FESHIA Platform'
  sortOrder: number
  isPublished: boolean
}

export interface EventItem {
  id: string
  title: string
  description: string
  imageUrl: string
  images?: string[]
  eventDate: string
  locationOrLink: string
  isVirtual: boolean
  isPublished: boolean
}

export interface CmsSection {
  id: string
  sectionKey: string
  title: string
  content: Record<string, string>
  updatedBy: string
  updatedAt: string
}

export interface NotificationItem {
  id: string
  recipientRole: UserRole | 'ALL'
  type: string
  title: string
  message: string
  referenceId?: string
  isRead: boolean
  createdAt: string
}

export interface AuditLog {
  id: string
  actorId: string
  actorName: string
  actorRole: UserRole
  action: string
  entityType: string
  entityId: string
  metadata: Record<string, string>
  createdAt: string
}

export type SyncProviderStatus = 'HEALTHY' | 'DEGRADED' | 'SUCCESS' | 'FAILED' | 'SKIPPED'

export interface SyncProviderHealthItem {
  provider: string
  status: SyncProviderStatus
  recordsCount: number
  fetched?: number
  upserted?: number
  durationMs?: number
  rateLimited?: boolean
  error?: string
  lastSync: string
}

export interface SyncRecentSourceItem {
  id: string
  universityId: string
  provider: string
  sourceUrl: string
  lastSyncedAt: string
}

export type PaymentStatus = 'PENDING' | 'PAID' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | string

export interface PaymentConfig {
  enabled: boolean
  amount: number
  currency: string
  description: string
  publicKeyConfigured?: boolean
  publicKey?: string | null
}

export interface StudentPayment {
  id: string
  enquiryId?: string | null
  enquiryReference?: string | null
  studentId?: string | null
  studentName?: string | null
  studentEmail?: string | null
  amount: number
  currency: string
  status: PaymentStatus
  reference: string
  description?: string | null
  customMessage?: string | null
  authorizationUrl?: string | null
  accessCode?: string | null
  channel?: string | null
  gatewayResponse?: string | null
  paidAt?: string | null
  createdAt: string
  updatedAt?: string
  student?: {
    id?: string
    name?: string | null
    email?: string | null
  } | null
  enquiry?: {
    id?: string
    referenceNumber?: string | null
    programmeInterest?: string | null
    destinationCountry?: string | null
  } | null
}

export type PaymentStatsPeriod =
  | 'all_time'
  | 'today'
  | 'this_week'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'last_year'

export interface PaymentStatsTimeseriesPoint {
  period: string
  revenue: number
  paidCount: number
  transactions: number
}

export interface PaymentStats {
  totalTransactions: number
  paidCount: number
  pendingCount: number
  failedCount: number
  paidRate: number
  revenueAmount: number
  revenueCurrency: string
  revenuePaidCount: number
  averagePaymentAmount: number | null
  outstandingAmount: number
  outstandingCount: number
  growthPercent: number | null
  configuredFee: {
    enabled: boolean
    amount: number
    currency: string
  }
  timeseries: PaymentStatsTimeseriesPoint[]
  generatedAt: string | null
}

export interface SystemSettings {
  invitationExpiryHours: number
  apiSyncIntervalHours: number
  enableAiDeepSearch: boolean
  enableAiChatbot: boolean
  aiDisclaimerText: string
  lastUniversitySyncAt: string
  syncHealth: SyncProviderHealthItem[]
}
