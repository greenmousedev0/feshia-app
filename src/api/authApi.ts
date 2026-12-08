import { useMutation, useQuery } from '@tanstack/react-query'
import { db } from './mockDb'
import type { User, UserRole } from './types'

const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms))

export const authKeys = {
  invitation: (token: string) => ['auth', 'invitation', token] as const,
}

export function useLogin() {
  return useMutation({
    mutationFn: async ({ email }: { email: string; password: string }): Promise<User> => {
      await delay(250)
      const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
      if (!user) {
        throw new Error('Invalid email or password. Try a demo role account below.')
      }
      if (user.status === 'INACTIVE') {
        throw new Error('This account has been deactivated. Contact Super Admin.')
      }
      return user
    },
  })
}

export function useValidateInvitation(token: string) {
  return useQuery({
    queryKey: authKeys.invitation(token),
    enabled: Boolean(token),
    queryFn: async () => {
      await delay(200)
      const inv = db.invitations.find((i) => i.token === token)
      if (!inv) {
        return { valid: false as const, reason: 'Invitation token is invalid or unrecognized.' }
      }
      if (inv.status === 'USED') {
        return { valid: false as const, reason: 'This single-use registration link has already been used.' }
      }
      if (inv.status === 'EXPIRED' || new Date(inv.expiresAt).getTime() < Date.now()) {
        return { valid: false as const, reason: 'This registration invitation has expired. Request a new link from your FESHIA advisor.' }
      }
      const enquiry = db.enquiries.find((e) => e.id === inv.enquiryId)
      if (!enquiry) {
        return { valid: false as const, reason: 'Associated enquiry record not found.' }
      }
      const existingUser = db.users.find(
        (u) => u.email.toLowerCase() === enquiry.email.toLowerCase(),
      )
      return {
        valid: true as const,
        invitation: inv,
        enquiry: {
          id: enquiry.id,
          referenceNumber: enquiry.referenceNumber,
          fullName: enquiry.fullName,
          email: enquiry.email,
          universityName: enquiry.universityName,
          destinationCountry: enquiry.destinationCountry,
        },
        hasExistingAccount: Boolean(existingUser),
      }
    },
  })
}

export function useRegisterInvited() {
  return useMutation({
    mutationFn: async ({
      token,
      fullName,
      email,
      phone,
    }: {
      token: string
      fullName: string
      email: string
      phone: string
      password: string
    }): Promise<User> => {
      await delay(300)
      const inv = db.invitations.find((i) => i.token === token && i.status === 'SENT')
      if (!inv) throw new Error('Invalid or expired invitation token.')

      const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
      if (existing) {
        throw new Error('An account with this email already exists. Please sign in to link your enquiry.')
      }

      const newUser: User = {
        id: `usr-student-${Date.now()}`,
        name: fullName,
        email,
        phone,
        role: 'REGISTERED_STUDENT',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      }
      db.users.push(newUser)
      db.studentProfiles.push({
        id: `prof-${Date.now()}`,
        userId: newUser.id,
        educationLevel: 'Prospective Applicant',
        studyInterest: '',
        preferredDestinations: [],
      })

      inv.status = 'USED'
      inv.usedAt = new Date().toISOString()

      const enq = db.enquiries.find((e) => e.id === inv.enquiryId)
      if (enq) {
        enq.studentUserId = newUser.id
        enq.registrationStatus = 'Registered'
      }

      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        actorId: newUser.id,
        actorName: newUser.name,
        actorRole: 'REGISTERED_STUDENT',
        action: 'INVITED_REGISTRATION_LINKED',
        entityType: 'Enquiry',
        entityId: enq?.referenceNumber ?? inv.enquiryId,
        metadata: { email },
        createdAt: new Date().toISOString(),
      })

      return newUser
    },
  })
}

export function getDashboardRouteForRole(role: UserRole): string {
  switch (role) {
    case 'REGISTERED_STUDENT':
      return '/workspace/student'
    case 'CUSTOMER_REP':
      return '/workspace/crm'
    case 'APPLICATION_ADMIN':
      return '/workspace/applications'
    case 'ARTICLE_ADMIN':
      return '/workspace/cms'
    case 'SUPER_ADMIN':
      return '/workspace/admin'
  }
}
