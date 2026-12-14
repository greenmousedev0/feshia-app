import AsyncStorage from '@react-native-async-storage/async-storage'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getDefaultStore } from 'jotai'
import {
  ApiError,
  CURRENT_USER_KEY,
  USE_MOCK_DB,
  apiClient,
  clearAuthStorage,
  delay,
  extract_message,
  getAccessToken,
  setAuthTokens,
} from './client'
import { db } from './mockDb'
import type { User, UserRole } from './types'
import { currentUserAtom, useAuth } from '@/store/authStore'

export interface AuthSessionResult {
  accessToken: string
  refreshToken?: string
  user: User
}

export interface LoginInput {
  email: string
  password: string
}

export interface ForgotPasswordInput {
  email: string
}

export interface ResetPasswordInput {
  token: string
  newPassword: string
}

export interface VerifyEmailInput {
  token: string
}

export interface VerifyEmailResult {
  message?: string
  user?: User
}

export interface ChangePasswordInput {
  currentPassword: string
  newPassword: string
}

export interface ChangePasswordResult {
  message?: string
  user?: User
}

export interface InvitedEnquirySummary {
  id: string
  referenceNumber: string
  fullName: string
  email: string
  universityName: string | null
  destinationCountry: string
}

export type ValidateInvitationResult =
  | {
      valid: true
      enquiry: InvitedEnquirySummary
      hasExistingAccount?: boolean
    }
  | {
      valid: false
      reason: string
    }

export interface RegisterInvitedInput {
  token: string
  fullName: string
  phone: string
  password: string
  email?: string
}

export const authKeys = {
  me: ['auth', 'me'] as const,
  invitation: (token: string) => ['auth', 'invitation', token] as const,
}

async function persistCachedUser(user: User): Promise<void> {
  await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user))
  getDefaultStore().set(currentUserAtom, user)
}

export async function fetchCurrentUser(): Promise<User> {
  if (USE_MOCK_DB) {
    await delay(120)
    const token = await getAccessToken()
    const rawUser = await AsyncStorage.getItem(CURRENT_USER_KEY)
    if (rawUser) {
      try {
        const parsed = JSON.parse(rawUser) as User | null
        if (parsed && typeof parsed === 'object') {
          return parsed
        }
      } catch {
        // Ignore malformed JSON
      }
    }
    if (!token) {
      await clearAuthStorage()
      throw new ApiError('Session expired. Please sign in again.', 401)
    }
    const fallbackUser = db.users[0]
    await persistCachedUser(fallbackUser)
    return fallbackUser
  }

  try {
    const user = await apiClient.get<User>('/auth/me')
    await persistCachedUser(user)
    return user
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      await clearAuthStorage()
    }
    throw err
  }
}

export function useCurrentUser(enabled = true) {
  return useQuery({
    queryKey: authKeys.me,
    enabled,
    staleTime: 60_000,
    retry: false,
    queryFn: fetchCurrentUser,
  })
}

export function useLogin() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ email, password }: LoginInput): Promise<AuthSessionResult> => {
      const normalizedEmail = email.trim()

      if (USE_MOCK_DB) {
        await delay(250)
        const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail.toLowerCase())
        if (!user) {
          throw new Error('Invalid email or password')
        }
        if (user.status === 'INACTIVE' || user.status === 'SUSPENDED') {
          throw new Error('This account has been deactivated. Contact Super Admin.')
        }
        const session: AuthSessionResult = {
          accessToken: `mock-access-${user.id}`,
          refreshToken: `mock-refresh-${user.id}`,
          user,
        }
        await setAuthTokens(session.accessToken, session.refreshToken)
        await persistCachedUser(session.user)
        queryClient.setQueryData(authKeys.me, session.user)
        return session
      }

      try {
        const session = await apiClient.post<AuthSessionResult>(
          '/auth/login',
          { email: normalizedEmail, password },
          { skipAuth: true },
        )
        if (session?.accessToken) {
          await setAuthTokens(session.accessToken, session.refreshToken)
        }
        if (session?.user) {
          await persistCachedUser(session.user)
          queryClient.setQueryData(authKeys.me, session.user)
        }
        return session
      } catch (err) {
        const message = extract_message(err, 'Invalid email or password')
        const status = err instanceof ApiError ? err.status : undefined
        const data = err instanceof ApiError ? err.data : undefined
        throw new ApiError(message, status, data)
      }
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const { clearSession } = useAuth()

  return useMutation({
    mutationFn: async (): Promise<void> => {
      try {
        if (!USE_MOCK_DB) {
          const token = await getAccessToken()
          if (token) {
            try {
              await apiClient.post('/auth/logout')
            } catch {
              // Best-effort server logout; local session must always be cleared
            }
          }
        }
      } finally {
        await clearSession()
        queryClient.removeQueries({ queryKey: ['notifications'] })
        queryClient.removeQueries({ queryKey: authKeys.me })
      }
    },
  })
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: async ({ email }: ForgotPasswordInput): Promise<{ message?: string }> => {
      const normalizedEmail = email.trim()

      if (USE_MOCK_DB) {
        await delay(200)
        return { message: 'If an account exists for that email, reset instructions have been sent.' }
      }

      try {
        return await apiClient.post<{ message?: string }>(
          '/auth/forgot-password',
          { email: normalizedEmail },
          { skipAuth: true },
        )
      } catch (err) {
        const message = extract_message(err, 'Unable to process password reset')
        const status = err instanceof ApiError ? err.status : undefined
        const data = err instanceof ApiError ? err.data : undefined
        throw new ApiError(message, status, data)
      }
    },
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async ({ token, newPassword }: ResetPasswordInput): Promise<{ message?: string }> => {
      const trimmedToken = token.trim()

      if (USE_MOCK_DB) {
        await delay(200)
        if (!trimmedToken) {
          throw new Error('Reset token is required')
        }
        return { message: 'Your password has been reset. You can now sign in.' }
      }

      try {
        return await apiClient.post<{ message?: string }>(
          '/auth/reset-password',
          { token: trimmedToken, newPassword },
          { skipAuth: true },
        )
      } catch (err) {
        const message = extract_message(err, 'Unable to reset password')
        const status = err instanceof ApiError ? err.status : undefined
        const data = err instanceof ApiError ? err.data : undefined
        throw new ApiError(message, status, data)
      }
    },
  })
}

export function useVerifyEmail() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ token }: VerifyEmailInput): Promise<VerifyEmailResult> => {
      const trimmedToken = token.trim()

      if (USE_MOCK_DB) {
        await delay(200)
        if (!trimmedToken) {
          throw new Error('Verification token is required')
        }
        const current = await getDefaultStore().get(currentUserAtom)
        const updatedUser = current
          ? { ...current, emailVerifiedAt: new Date().toISOString() }
          : undefined
        if (updatedUser) {
          await persistCachedUser(updatedUser)
          queryClient.setQueryData(authKeys.me, updatedUser)
        }
        return { message: 'Email verified successfully.', user: updatedUser }
      }

      try {
        const result = await apiClient.post<VerifyEmailResult>(
          '/auth/verify-email',
          { token: trimmedToken },
          { skipAuth: true },
        )
        if (result?.user) {
          await persistCachedUser(result.user)
          queryClient.setQueryData(authKeys.me, result.user)
        }
        return result
      } catch (err) {
        const message = extract_message(err, 'Unable to verify email')
        const status = err instanceof ApiError ? err.status : undefined
        const data = err instanceof ApiError ? err.data : undefined
        throw new ApiError(message, status, data)
      }
    },
  })
}

export function useChangePassword() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      currentPassword,
      newPassword,
    }: ChangePasswordInput): Promise<ChangePasswordResult> => {
      if (USE_MOCK_DB) {
        await delay(200)
        const current = await getDefaultStore().get(currentUserAtom)
        const updatedUser = current ? { ...current, mustChangePassword: false } : undefined
        if (updatedUser) {
          await persistCachedUser(updatedUser)
          queryClient.setQueryData(authKeys.me, updatedUser)
        }
        return { message: 'Password updated successfully.', user: updatedUser }
      }

      const result = await apiClient.post<ChangePasswordResult>('/auth/change-password', {
        currentPassword,
        newPassword,
      })

      if (result?.user) {
        await persistCachedUser(result.user)
        queryClient.setQueryData(authKeys.me, result.user)
      } else {
        const cachedUser =
          (await getDefaultStore().get(currentUserAtom)) ??
          queryClient.getQueryData<User>(authKeys.me)
        if (cachedUser) {
          const patched: User = { ...cachedUser, mustChangePassword: false }
          await persistCachedUser(patched)
          queryClient.setQueryData(authKeys.me, patched)
        }
      }

      void queryClient.invalidateQueries({ queryKey: authKeys.me })
      return result
    },
  })
}

export function useValidateInvitation(token: string) {
  return useQuery({
    queryKey: authKeys.invitation(token),
    enabled: Boolean(token),
    retry: false,
    queryFn: async (): Promise<ValidateInvitationResult> => {
      if (USE_MOCK_DB) {
        await delay(200)
        const inv = db.invitations.find((i) => i.token === token)
        if (!inv) {
          return { valid: false, reason: 'Invitation token is invalid or unrecognized.' }
        }
        if (inv.status === 'USED') {
          return { valid: false, reason: 'This single-use registration link has already been used.' }
        }
        if (inv.status === 'EXPIRED' || new Date(inv.expiresAt).getTime() < Date.now()) {
          return {
            valid: false,
            reason:
              'This registration invitation has expired. Request a new link from your FESHIA advisor.',
          }
        }
        const enquiry = db.enquiries.find((e) => e.id === inv.enquiryId)
        if (!enquiry) {
          return { valid: false, reason: 'Associated enquiry record not found.' }
        }
        const existingUser = db.users.find(
          (u) => u.email.toLowerCase() === enquiry.email.toLowerCase(),
        )
        return {
          valid: true,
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
      }

      try {
        return await apiClient.get<ValidateInvitationResult>('/auth/invitations/validate', {
          params: { token },
          skipAuth: true,
        })
      } catch (err) {
        if (
          err instanceof ApiError &&
          err.status !== undefined &&
          err.status >= 400 &&
          err.status < 500
        ) {
          return {
            valid: false,
            reason: extract_message(err, 'Invitation token is invalid or expired.'),
          }
        }
        throw err
      }
    },
  })
}

export function useRegisterInvited() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      token,
      fullName,
      email,
      phone,
      password,
    }: RegisterInvitedInput): Promise<AuthSessionResult> => {
      const name = fullName.trim()
      const trimmedPhone = phone.trim()

      if (USE_MOCK_DB) {
        await delay(300)
        const inv = db.invitations.find((i) => i.token === token && i.status === 'SENT')
        if (!inv) throw new Error('Invalid or expired invitation token.')

        const enq = db.enquiries.find((e) => e.id === inv.enquiryId)
        const targetEmail = email ?? enq?.email ?? ''
        const existing = db.users.find((u) => u.email.toLowerCase() === targetEmail.toLowerCase())
        if (existing) {
          throw new Error('An account with this email already exists. Please sign in to link your enquiry.')
        }

        const newUser: User = {
          id: `usr-student-${Date.now()}`,
          name,
          email: targetEmail,
          phone: trimmedPhone,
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
          metadata: { email: targetEmail },
          createdAt: new Date().toISOString(),
        })

        const session: AuthSessionResult = {
          accessToken: `mock-access-${newUser.id}`,
          refreshToken: `mock-refresh-${newUser.id}`,
          user: newUser,
        }
        await setAuthTokens(session.accessToken, session.refreshToken)
        await persistCachedUser(session.user)
        queryClient.setQueryData(authKeys.me, session.user)
        return session
      }

      const session = await apiClient.post<AuthSessionResult>(
        '/auth/register-invited',
        {
          token,
          name,
          phone: trimmedPhone,
          password,
        },
        { skipAuth: true },
      )

      if (session?.accessToken) {
        await setAuthTokens(session.accessToken, session.refreshToken)
      }
      if (session?.user) {
        await persistCachedUser(session.user)
        queryClient.setQueryData(authKeys.me, session.user)
      }

      return session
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
