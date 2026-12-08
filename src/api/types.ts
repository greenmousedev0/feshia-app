export type UserRole =
  | 'REGISTERED_STUDENT'
  | 'CUSTOMER_REP'
  | 'APPLICATION_ADMIN'
  | 'ARTICLE_ADMIN'
  | 'SUPER_ADMIN'

export type UserStatus = 'ACTIVE' | 'INACTIVE'

export interface User {
  id: string
  name: string
  email: string
  phone: string
  role: UserRole
  status: UserStatus
  createdAt: string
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
  level: 'Undergraduate' | 'Postgraduate' | 'PhD' | 'Foundation'
  requirements: string | null
  tuition: string | null
  intakes: string | null
}

export interface University {
  id: string
  name: string
  country: string
  stateProvince: string | null
  website: string | null
  domain: string | null
  overview: string | null
  logoUrl: string | null
  isFeatured: boolean
  sources: UniversitySource[]
  programmes: Programme[]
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
  consentGiven: boolean
  createdAt: string
}

export type ActivityType =
  | 'CALL'
  | 'EMAIL'
  | 'MEETING'
  | 'NOTE'
  | 'STATUS_CHANGE'
  | 'STUDENT_FOLLOWUP'

export interface LeadActivity {
  id: string
  enquiryId: string
  adminId: string | null
  adminName: string | null
  studentId: string | null
  type: ActivityType
  notes: string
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

export interface Appointment {
  id: string
  studentId: string
  studentName: string
  adminId: string | null
  adminName: string | null
  scheduledAt: string
  type: 'Initial Consultation' | 'Document Review' | 'Visa Guidance' | 'University Selection'
  notes: string
  status: AppointmentStatus
}

export type BlogStatus = 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'

export interface BlogPost {
  id: string
  title: string
  slug: string
  content: string
  excerpt: string
  coverImage: string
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
  eventDate: string
  locationOrLink: string
  isVirtual: boolean
  isPublished: boolean
}

export interface CmsSection {
  id: string
  sectionKey: 'about_us' | 'home_hero' | 'contact_info'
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

export interface SystemSettings {
  invitationExpiryHours: number
  apiSyncIntervalHours: number
  enableAiDeepSearch: boolean
  enableAiChatbot: boolean
  aiDisclaimerText: string
  lastUniversitySyncAt: string
  syncHealth: {
    provider: string
    status: 'HEALTHY' | 'DEGRADED'
    recordsCount: number
    lastSync: string
  }[]
}
