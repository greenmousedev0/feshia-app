import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { db } from './mockDb'
import type { ActivityType, LeadStatus } from './types'

const delay = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms))

export const crmKeys = {
  all: ['crm'] as const,
  stats: ['crm', 'stats'] as const,
  leads: (filters?: { search?: string; status?: string; source?: string }) =>
    ['crm', 'leads', filters] as const,
  lead: (id: string) => ['crm', 'lead', id] as const,
  appAdmins: ['crm', 'app-admins'] as const,
}

export function useCrmStats() {
  return useQuery({
    queryKey: crmKeys.stats,
    queryFn: async () => {
      await delay()
      const total = db.enquiries.length
      const newLeads = db.enquiries.filter((e) => e.leadStatus === 'New Lead').length
      const contacted = db.enquiries.filter((e) =>
        ['Contacted', 'Contact Attempted', 'Awaiting Response'].includes(e.leadStatus),
      ).length
      const qualified = db.enquiries.filter((e) => e.leadStatus === 'Qualified').length
      const transferred = db.enquiries.filter(
        (e) => e.leadStatus === 'Transferred to Application Admin',
      ).length
      const registered = db.enquiries.filter(
        (e) => e.registrationStatus === 'Registered',
      ).length
      return { total, newLeads, contacted, qualified, transferred, registered }
    },
  })
}

export function useCrmLeads(filters?: { search?: string; status?: string; source?: string }) {
  return useQuery({
    queryKey: crmKeys.leads(filters),
    queryFn: async () => {
      await delay()
      let items = [...db.enquiries]
      if (filters?.status && filters.status !== 'ALL') {
        items = items.filter((e) => e.leadStatus === filters.status)
      }
      if (filters?.source && filters.source !== 'ALL') {
        items = items.filter((e) => e.source === filters.source)
      }
      if (filters?.search?.trim()) {
        const q = filters.search.toLowerCase()
        items = items.filter(
          (e) =>
            e.fullName.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            e.phone.includes(q) ||
            e.referenceNumber.toLowerCase().includes(q),
        )
      }
      return items
    },
  })
}

export function useCrmLeadDetail(id: string) {
  return useQuery({
    queryKey: crmKeys.lead(id),
    enabled: Boolean(id),
    queryFn: async () => {
      await delay()
      const lead = db.enquiries.find((e) => e.id === id)
      if (!lead) throw new Error('Lead not found')
      const activities = db.activities
        .filter((a) => a.enquiryId === id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      const emails = db.emails.filter((m) => m.enquiryId === id)
      const invitation = db.invitations.find((inv) => inv.enquiryId === id) ?? null
      const transfer = db.transfers.find((t) => t.enquiryId === id) ?? null
      return { lead, activities, emails, invitation, transfer }
    },
  })
}

export function useApplicationAdmins() {
  return useQuery({
    queryKey: crmKeys.appAdmins,
    queryFn: async () => {
      await delay(80)
      return db.users.filter((u) => u.role === 'APPLICATION_ADMIN' && u.status === 'ACTIVE')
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
      leadStatus: LeadStatus
      adminId: string
      adminName: string
    }) => {
      await delay(180)
      const lead = db.enquiries.find((e) => e.id === leadId)
      if (!lead) throw new Error('Lead not found')
      if (lead.leadStatus === 'Transferred to Application Admin') {
        throw new Error('Transferred records are owned by Application Admin.')
      }
      lead.leadStatus = leadStatus
      lead.studentFacingStatus =
        leadStatus === 'Qualified'
          ? 'Qualified for Application Support'
          : leadStatus === 'Contacted'
            ? 'Advisor Contacted'
            : leadStatus

      db.activities.unshift({
        id: `act-${Date.now()}`,
        enquiryId: leadId,
        adminId,
        adminName,
        studentId: null,
        type: 'STATUS_CHANGE',
        notes: `Status updated to ${leadStatus}`,
        isInternal: true,
        followUpAt: null,
        createdAt: new Date().toISOString(),
      })
      return lead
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
      adminId: string
      adminName: string
    }) => {
      await delay(180)
      const activity = {
        id: `act-${Date.now()}`,
        enquiryId: leadId,
        adminId: payload.adminId,
        adminName: payload.adminName,
        studentId: null,
        type: payload.type,
        notes: payload.notes,
        isInternal: payload.isInternal,
        followUpAt: payload.followUpAt ?? null,
        createdAt: new Date().toISOString(),
      }
      db.activities.unshift(activity)
      return activity
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.lead(leadId) })
    },
  })
}

export function useSendProspectEmail(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      subject: string
      body: string
      senderId: string
      senderName: string
    }) => {
      await delay(260)
      const lead = db.enquiries.find((e) => e.id === leadId)
      if (!lead) throw new Error('Lead not found')

      // Ensure active invitation exists
      let inv = db.invitations.find((i) => i.enquiryId === leadId && i.status === 'SENT')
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

      const emailRecord = {
        id: `eml-${Date.now()}`,
        enquiryId: leadId,
        senderId: payload.senderId,
        senderName: payload.senderName,
        recipientEmail: lead.email,
        subject: payload.subject,
        body: payload.body,
        deliveryStatus: 'DELIVERED' as const,
        sentAt: new Date().toISOString(),
      }
      db.emails.unshift(emailRecord)
      db.activities.unshift({
        id: `act-${Date.now()}`,
        enquiryId: leadId,
        adminId: payload.senderId,
        adminName: payload.senderName,
        studentId: null,
        type: 'EMAIL',
        notes: `Sent branded email "${payload.subject}" with registration link.`,
        isInternal: false,
        followUpAt: null,
        createdAt: new Date().toISOString(),
      })

      return { emailRecord, invitation: inv }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.all })
    },
  })
}

export function useRegenerateInvitation(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await delay(180)
      const lead = db.enquiries.find((e) => e.id === leadId)
      if (!lead) throw new Error('Lead not found')
      db.invitations.forEach((i) => {
        if (i.enquiryId === leadId && i.status === 'SENT') i.status = 'EXPIRED'
      })
      const token = `fsh-inv-${lead.referenceNumber.toLowerCase()}-${Math.random().toString(36).slice(2, 7)}`
      const inv = {
        id: `inv-${Date.now()}`,
        enquiryId: leadId,
        token,
        expiresAt: new Date(
          Date.now() + db.settings.invitationExpiryHours * 3600 * 1000,
        ).toISOString(),
        usedAt: null,
        status: 'SENT' as const,
        createdAt: new Date().toISOString(),
      }
      db.invitations.unshift(inv)
      lead.registrationStatus = 'Invitation Sent'
      return inv
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.lead(leadId) })
    },
  })
}

export function useTransferLead(leadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      toAppAdminId: string
      handoverNotes: string
      fromRepId: string
      fromRepName: string
    }) => {
      await delay(240)
      const lead = db.enquiries.find((e) => e.id === leadId)
      if (!lead) throw new Error('Lead not found')
      if (lead.leadStatus !== 'Qualified') {
        throw new Error('Only Qualified prospects can be transferred to Application Admin.')
      }
      const targetAdmin = db.users.find((u) => u.id === payload.toAppAdminId)
      if (!targetAdmin) throw new Error('Target Application Admin not found')

      lead.leadStatus = 'Transferred to Application Admin'
      lead.studentFacingStatus = 'Transferred to Application Team'

      const transfer = {
        id: `trf-${Date.now()}`,
        enquiryId: leadId,
        fromRepId: payload.fromRepId,
        fromRepName: payload.fromRepName,
        toAppAdminId: targetAdmin.id,
        toAppAdminName: targetAdmin.name,
        handoverNotes: payload.handoverNotes,
        status: 'PENDING' as const,
        acceptedAt: null,
        createdAt: new Date().toISOString(),
      }
      db.transfers.unshift(transfer)

      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        actorId: payload.fromRepId,
        actorName: payload.fromRepName,
        actorRole: 'CUSTOMER_REP',
        action: 'PROSPECT_TRANSFERRED',
        entityType: 'Enquiry',
        entityId: lead.referenceNumber,
        metadata: { toAdmin: targetAdmin.name },
        createdAt: new Date().toISOString(),
      })

      return transfer
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmKeys.all })
      queryClient.invalidateQueries({ queryKey: ['applications'] })
    },
  })
}
