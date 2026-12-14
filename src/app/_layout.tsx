import '../../global.css'
import { useEffect, useRef, useState } from 'react'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { Stack, usePathname, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { HeroUINativeProvider } from 'heroui-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { authKeys, fetchCurrentUser } from '@/api/authApi'
import {
  USE_MOCK_DB,
  getAccessToken,
  registerUnauthorizedCallback,
} from '@/api/client'
import { EnquiryModal } from '@/components/shared/EnquiryModal'
import { AiChatbotSheet } from '@/components/shared/AiChatbotSheet'
import { hydrateAuthSession, useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

function AuthSessionBootstrap() {
  const router = useRouter()
  const pathname = usePathname()
  const pathnameRef = useRef(pathname)
  const queryClient = useQueryClient()
  const { isHydrated, setSession } = useAuth()
  const restoredRef = useRef(false)

  useEffect(() => {
    pathnameRef.current = pathname
  }, [pathname])

  useEffect(() => {
    void hydrateAuthSession()
  }, [])

  useEffect(() => {
    return registerUnauthorizedCallback(() => {
      queryClient.removeQueries({ queryKey: authKeys.me })
      const current = pathnameRef.current
      if (
        current !== '/auth/login' &&
        current !== '/auth/register' &&
        current !== '/auth/forgot-password'
      ) {
        router.replace('/auth/login')
      }
    })
  }, [queryClient, router])

  useEffect(() => {
    if (!isHydrated || restoredRef.current) return
    restoredRef.current = true

    if (USE_MOCK_DB) return

    void (async () => {
      const token = await getAccessToken()
      if (!token) return
      try {
        const user = await fetchCurrentUser()
        await setSession(user)
        queryClient.setQueryData(authKeys.me, user)
      } catch {
        // 401/403 clears auth storage in fetchCurrentUser and triggers unauthorized callback
      }
    })()
  }, [isHydrated, queryClient, setSession])

  return null
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  )

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
        <SafeAreaProvider>
          <HeroUINativeProvider
            config={{
              textProps: { maxFontSizeMultiplier: 2 },
              devInfo: { stylingPrinciples: false },
            }}
          >
            <QueryClientProvider client={queryClient}>
              <AuthSessionBootstrap />
              <StatusBar style="dark" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.background },
                }}
              />
              <EnquiryModal />
              <AiChatbotSheet />
            </QueryClientProvider>
          </HeroUINativeProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  )
}
