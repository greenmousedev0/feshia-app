import AsyncStorage from '@react-native-async-storage/async-storage'
import { atom, useAtom } from 'jotai'
import { atomWithStorage, createJSONStorage } from 'jotai/utils'
import type { User } from '@/api/types'

const storage = createJSONStorage<User | null>(() => AsyncStorage)

export const currentUserAtom = atomWithStorage<User | null>(
  'feshia_current_user',
  null,
  storage,
)

export const readNotificationIdsAtom = atom<string[]>([])

export function useAuth() {
  const [user, setUser] = useAtom(currentUserAtom)
  return {
    user,
    isAuthenticated: Boolean(user),
    login: (nextUser: User) => setUser(nextUser),
    logout: () => setUser(null),
  }
}
