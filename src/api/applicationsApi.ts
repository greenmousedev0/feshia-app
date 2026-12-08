import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { db } from './mockDb'
import type { ActivityType, ApplicationProcessingStatus } from './types'

const delay = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms))

export const applicationsKeys = {
  all: ['applications'] as const,
  stats: ['applications', 'stats'] as const,
  list: (filters?: { status?: string; search?: string }) =>
    ['applications', 'list', filters] as const,
  detail: (id: string) => ['applications', 'detail', id] as const,
}

export function useApplicationsStats() {
  return useQuery({
    queryKey: applicationsKeys.stats,
    queryFn: async () => {
      await delay()
      const pendingHandovers = db.transfers.filter((t) => t.status === 'PENDING').length
      const acceptedHandovers = db.transfers.filter((t) => t.status === 'ACCEPTED').length
      const activeProcessing = db.applications.filter(
        (a) => !['Admission Completed', 'Not Proceeding', 'Closed'].includes(a.processingStatus),
      ).length
      const completed = db.applications.filter(
        (a) => a.processingStatus === 'Admission Completed',
      ).length
      return { pendingHandovers, acceptedHandovers, activeProcessing, completed }
    },
  })
}

export function useApplicationsList(filters?: { status?: string; search?: string }) {
  return useQuery({
    queryKey: applicationsKeys.list(filters),
    queryFn: async () => {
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
        records = records.filter((r) => r.application.processingStatus === filters.status)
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

      return { pendingTransfers, records }
    },
  })
}

export function useApplicationDetail(applicationId: string) {
  return useQuery({
    queryKey: applicationsKeys.detail(applicationId),
    enabled: Boolean(applicationId),
    queryFn: async () => {
      await delay()
      const application = db.applications.find((a) => a.id === applicationId)
      if (!application) throw new Error('Application record not found')
      const enquiry = db.enquiries.find((e) => e.id === application.enquiryId)
      if (!enquiry) throw new Error('Enquiry not found')
      const transfer = db.transfers.find((t) => t.enquiryId === enquiry.id) ?? null
      const activities = db.activities
        .filter((a) => a.enquiryId === enquiry.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      return { application, enquiry, transfer, activities }
    },
  })
}

export function useAcceptHandover() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      transferId,
      adminId,
      adminName,
    }: {
      transferId: string
      adminId: string
      adminName: string
    }) => {
      await delay(240)
      const transfer = db.transfers.find((t) => t.id === transferId)
      if (!transfer) throw new Error('Handover not found')
      transfer.status = 'ACCEPTED'
      transfer.acceptedAt = new Date().toISOString()

      const appRecord = {
        id: `app-${Date.now()}`,
        enquiryId: transfer.enquiryId,
        ownerAdminId: adminId,
        ownerAdminName: adminName,
        processingStatus: 'Handover Accepted' as const,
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
        actorId: adminId,
        actorName: adminName,
        actorRole: 'APPLICATION_ADMIN',
        action: 'HANDOVER_ACCEPTED',
        entityType: 'ApplicationRecord',
        entityId: enquiry?.referenceNumber ?? transfer.enquiryId,
        metadata: { fromRep: transfer.fromRepName },
        createdAt: new Date().toISOString(),
      })

      return appRecord
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationsKeys.all })
      queryClient.invalidateQueries({ queryKey: ['crm'] })
    },
  })
}

export function useUpdateApplicationStatus(applicationId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      processingStatus: ApplicationProcessingStatus
      internalNotes?: string
      adminId: string
      adminName: string
    }) => {
      await delay(200)
      const app = db.applications.find((a) => a.id === applicationId)
      if (!app) throw new Error('Application record not found')
      app.processingStatus = payload.processingStatus
      if (payload.internalNotes !== undefined) app.internalNotes = payload.internalNotes
      app.updatedAt = new Date().toISOString()

      const enquiry = db.enquiries.find((e) => e.id === app.enquiryId)
      if (enquiry) {
        enquiry.studentFacingStatus = payload.processingStatus
      }

      db.activities.unshift({
        id: `act-${Date.now()}`,
        enquiryId: app.enquiryId,
        adminId: payload.adminId,
        adminName: payload.adminName,
        studentId: null,
        type: 'STATUS_CHANGE',
        notes: `Application processing stage updated to "${payload.processingStatus}".`,
        isInternal: true,
        followUpAt: null,
        createdAt: new Date().toISOString(),
      })
      return app
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationsKeys.all })
    },
  })
}

export function useAddApplicationActivity(applicationId: string, enquiryId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      type: ActivityType
      notes: string
      isInternal: boolean
      adminId: string
      adminName: string
    }) => {
      await delay(180)
      const activity = {
        id: `act-${Date.now()}`,
        enquiryId,
        adminId: payload.adminId,
        adminName: payload.adminName,
        studentId: null,
        type: payload.type,
        notes: payload.notes,
        isInternal: payload.isInternal,
        followUpAt: null,
        createdAt: new Date().toISOString(),
      }
      db.activities.unshift(activity)
      return activity
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationsKeys.detail(applicationId) })
    },
  })
}
