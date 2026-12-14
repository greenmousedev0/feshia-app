import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'expo-router'
import { AlertCircle } from 'lucide-react-native'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { getDashboardRouteForRole, useLogin } from '@/api/authApi'
import { USE_MOCK_DB, extract_message } from '@/api/client'
import { mockUsers } from '@/api/mockDb'
import { DemoAccountsCard } from '@/app/(tabs)/_components/PortalCards'
import { FormInput } from '@/components/forms/FormInput'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(4, 'Password is required'),
})

type LoginValues = z.infer<typeof loginSchema>

export default function LoginScreen() {
  const router = useRouter()
  const { setSession } = useAuth()
  const loginMutation = useLogin()
  const [formError, setFormError] = useState<string | null>(null)

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  })

  const demoAccounts = mockUsers.filter(
    (u, idx, arr) => arr.findIndex((x) => x.role === u.role) === idx,
  )

  const handleLogin = async (values: LoginValues) => {
    setFormError(null)
    try {
      const session = await loginMutation.mutateAsync(values)
      await setSession(session.user, {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      })
      router.replace(getDashboardRouteForRole(session.user.role) as never)
    } catch (err) {
      setFormError(extract_message(err, 'Invalid email or password'))
    }
  }

  const quickLogin = async (email: string) => {
    if (!USE_MOCK_DB) return
    const user = mockUsers.find((u) => u.email === email)
    if (!user) return
    await setSession(user, {
      accessToken: `mock-access-${user.id}`,
      refreshToken: `mock-refresh-${user.id}`,
    })
    router.replace(getDashboardRouteForRole(user.role) as never)
  }

  return (
    <KeyboardAwareScreen contentStyle={styles.screenContent}>
      <BrandLogo compact />
      <ScreenHeader
        title="Sign In"
        description="Access your Student Portal or FESHIA Administrative Workspace."
        showBack
      />

      <Card>
        <CardHeader>
          <CardTitle>Account Credentials</CardTitle>
          <CardDescription>
            {USE_MOCK_DB
              ? 'Sign in with your registered email, or test a role workspace below.'
              : 'Sign in with your registered email and password.'}
          </CardDescription>
        </CardHeader>
        <CardContent style={styles.form}>
          <FormInput
            control={form.control}
            name="email"
            label="Email Address"
            required
            placeholder="you@feshia.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="next"
          />
          <FormInput
            control={form.control}
            name="password"
            label="Password"
            required
            placeholder="Enter your password"
            secureTextEntry
            autoComplete="password"
            returnKeyType="done"
            onSubmitEditing={() => form.handleSubmit(handleLogin)()}
          />

          <View style={styles.linksRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Forgot password? Reset your password"
              style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
              onPress={() => router.push('/auth/forgot-password')}
            >
              <Text style={styles.accentLink} maxFontSizeMultiplier={2}>
                Forgot password?
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Have an invitation link? Register student account"
              style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
              onPress={() =>
                USE_MOCK_DB
                  ? router.push({
                      pathname: '/auth/register',
                      params: { token: 'fsh-inv-daniel-2026' },
                    })
                  : router.push('/auth/register')
              }
            >
              <Text style={styles.mutedLink} maxFontSizeMultiplier={2}>
                Have an invitation link?
              </Text>
            </Pressable>
          </View>

          {formError ? (
            <View style={styles.errorBanner} accessibilityLiveRegion="polite">
              <AlertCircle size={16} color={colors.destructive} />
              <Text style={styles.errorBannerText} maxFontSizeMultiplier={2}>
                {formError}
              </Text>
            </View>
          ) : null}

          <Button
            variant="accent"
            fullWidth
            loading={loginMutation.isPending}
            accessibilityLabel="Sign in with email and password"
            onPress={() => form.handleSubmit(handleLogin)()}
          >
            Sign In
          </Button>
        </CardContent>
      </Card>

      {USE_MOCK_DB ? (
        <View style={styles.demoSection}>
          <Text style={styles.sectionLabel} maxFontSizeMultiplier={2}>
            Quick Role Preview
          </Text>
          <DemoAccountsCard
            accounts={demoAccounts}
            onQuickLogin={(acc) => void quickLogin(acc.email)}
          />
        </View>
      ) : null}
    </KeyboardAwareScreen>
  )
}

const styles = StyleSheet.create({
  screenContent: {
    paddingTop: 12,
    paddingBottom: 32,
  },
  form: {
    gap: 14,
  },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  linkBtn: {
    minHeight: MIN_TAP,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  accentLink: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  mutedLink: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(220, 38, 38, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.28)',
    borderRadius: radii.md,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18.5,
    fontWeight: '600',
    color: colors.destructive,
  },
  demoSection: {
    gap: 10,
    marginTop: 4,
  },
  sectionLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.mutedForeground,
    paddingHorizontal: 2,
  },
  pressed: {
    opacity: 0.85,
  },
})
