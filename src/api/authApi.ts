import AsyncStorage from '@react-native-async-storage/async-storage'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getDefaultStore } from 'jotai'
import {
  ApiError,
  CURRENT_USER_KEY,
  apiClient,
  clearAuthStorage,
  extract_message,
  getAccessToken,
  setAuthTokens,
} from './client'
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

function normalizeUser(user: User): User {
  return {
    ...user,
    status: user.status ?? 'ACTIVE',
  }
}

async function persistCachedUser(user: User): Promise<void> {
  const normalized = normalizeUser(user)
  await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(normalized))
  getDefaultStore().set(currentUserAtom, normalized)
}

export async function fetchCurrentUser(): Promise<User | null> {
  const token = await getAccessToken()
  if (!token) return null

  try {
    const rawUser = await apiClient.get<User>('/auth/me')
    const user = normalizeUser(rawUser)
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
          const user = normalizeUser(session.user)
          await persistCachedUser(user)
          queryClient.setQueryData(authKeys.me, user)
          return { ...session, user }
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
        const token = await getAccessToken()
        if (token) {
          try {
            await apiClient.post('/auth/logout')
          } catch {
            // Best-effort server logout; local session must always be cleared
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
      phone,
      password,
    }: RegisterInvitedInput): Promise<AuthSessionResult> => {
      const name = fullName.trim()
      const trimmedPhone = phone.trim()

      try {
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
          const user = normalizeUser(session.user)
          await persistCachedUser(user)
          queryClient.setQueryData(authKeys.me, user)
          return { ...session, user }
        }

        return session
      } catch (err) {
        const message = extract_message(err, 'Registration failed')
        const status = err instanceof ApiError ? err.status : undefined
        const data = err instanceof ApiError ? err.data : undefined
        throw new ApiError(message, status, data)
      }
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
