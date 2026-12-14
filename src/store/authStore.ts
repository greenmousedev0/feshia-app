import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect } from 'react'
import { atom, getDefaultStore, useAtom, useAtomValue } from 'jotai'
import { atomWithStorage, createJSONStorage } from 'jotai/utils'
import {
  ACCESS_TOKEN_KEY,
  CURRENT_USER_KEY,
  REFRESH_TOKEN_KEY,
  clearAuthStorage,
  onAuthCleared,
  setAuthTokens,
} from '@/api/client'
import type { User } from '@/api/types'

export interface AuthTokens {
  accessToken: string
  refreshToken?: string | null
}

const storage = createJSONStorage<User | null>(() => AsyncStorage)

export const currentUserAtom = atomWithStorage<User | null>(
  CURRENT_USER_KEY,
  null,
  storage,
)

export const authTokensAtom = atom<{
  accessToken: string | null
  refreshToken: string | null
}>({
  accessToken: null,
  refreshToken: null,
})

export const authHydratedAtom = atom<boolean>(false)

export const readNotificationIdsAtom = atom<string[]>([])

let hydrationPromise: Promise<void> | null = null

export function hydrateAuthSession(): Promise<void> {
  if (hydrationPromise) return hydrationPromise

  hydrationPromise = (async () => {
    const store = getDefaultStore()
    try {
      const entries = await AsyncStorage.multiGet([
        ACCESS_TOKEN_KEY,
        REFRESH_TOKEN_KEY,
        CURRENT_USER_KEY,
      ])
      const map = new Map(entries)
      const accessToken = map.get(ACCESS_TOKEN_KEY) ?? null
      const refreshToken = map.get(REFRESH_TOKEN_KEY) ?? null
      const rawUser = map.get(CURRENT_USER_KEY)

      store.set(authTokensAtom, { accessToken, refreshToken })

      if (rawUser) {
        try {
          const parsedUser = JSON.parse(rawUser) as User | null
          if (parsedUser && typeof parsedUser === 'object') {
            store.set(currentUserAtom, parsedUser)
          }
        } catch {
          // Ignore malformed cached user JSON
        }
      }
    } finally {
      store.set(authHydratedAtom, true)
    }
  })()

  return hydrationPromise
}

// Keep Jotai auth atoms synchronized when client.ts clears auth storage (e.g. failed refresh)
onAuthCleared(() => {
  const store = getDefaultStore()
  store.set(currentUserAtom, null)
  store.set(authTokensAtom, { accessToken: null, refreshToken: null })
})

export function useAuth() {
  const [user, setUser] = useAtom(currentUserAtom)
  const [tokens, setTokens] = useAtom(authTokensAtom)
  const isHydrated = useAtomValue(authHydratedAtom)

  useEffect(() => {
    if (!isHydrated) {
      void hydrateAuthSession()
    }
  }, [isHydrated])

  const setSession = async (nextUser: User, nextTokens?: AuthTokens) => {
    setUser(nextUser)
    if (nextTokens?.accessToken) {
      await setAuthTokens(nextTokens.accessToken, nextTokens.refreshToken)
      setTokens((prev) => ({
        accessToken: nextTokens.accessToken,
        refreshToken:
          nextTokens.refreshToken !== undefined
            ? nextTokens.refreshToken
            : prev.refreshToken,
      }))
    }
  }

  const clearSession = async () => {
    setUser(null)
    setTokens({ accessToken: null, refreshToken: null })
    await clearAuthStorage()
  }

  return {
    user,
    isAuthenticated: Boolean(user),
    isHydrated,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    setSession,
    clearSession,
    login: setSession,
    logout: clearSession,
  }
}
