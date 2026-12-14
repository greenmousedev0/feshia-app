import { useRouter } from 'expo-router'
import { Link2, LogIn } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getDashboardRouteForRole, useLogout } from '@/api/authApi'
import { USE_MOCK_DB } from '@/api/client'
import { mockUsers } from '@/api/mockDb'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'
import { ActiveProfileCard, DemoAccountsCard } from './_components/PortalCards'

export default function PortalScreen() {
  const router = useRouter()
  const { user, isAuthenticated, setSession } = useAuth()
  const logoutMutation = useLogout()

  const demoAccounts = mockUsers.filter(
    (u, idx, arr) => arr.findIndex((x) => x.role === u.role) === idx,
  )

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <BrandLogo compact />
        <ScreenHeader
          title={isAuthenticated ? 'Your Workspace' : 'FESHIA Portal'}
          description={
            isAuthenticated
              ? 'Open your role workspace, check alerts, or update your profile.'
              : USE_MOCK_DB
                ? 'Sign in to track your admissions enquiry or test any staff workspace below.'
                : 'Sign in to track your admissions enquiry or access your FESHIA workspace.'
          }
        />

        {isAuthenticated && user ? (
          <ActiveProfileCard
            user={user}
            onLogout={() => void logoutMutation.mutateAsync()}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Sign In or Register</CardTitle>
              <CardDescription>
                Use your registered email to sign in, or link an existing enquiry with your
                advisor invitation link.
              </CardDescription>
            </CardHeader>
            <CardContent style={styles.authBtns}>
              <Button
                variant="accent"
                fullWidth
                accessibilityLabel="Sign in with email and password"
                icon={<LogIn size={16} color={colors.accentForeground} />}
                onPress={() => router.push('/auth/login')}
              >
                Sign In with Email
              </Button>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText} maxFontSizeMultiplier={2}>
                  Invited student?
                </Text>
                <View style={styles.dividerLine} />
              </View>

              <Button
                variant="outline"
                fullWidth
                accessibilityLabel={
                  USE_MOCK_DB
                    ? 'Use sample advisor invitation link to register'
                    : 'Register with your advisor invitation link'
                }
                icon={<Link2 size={16} color={colors.foreground} />}
                onPress={() =>
                  USE_MOCK_DB
                    ? router.push({
                        pathname: '/auth/register',
                        params: { token: 'fsh-inv-daniel-2026' },
                      })
                    : router.push('/auth/register')
                }
              >
                {USE_MOCK_DB ? 'Use Sample Invitation Link' : 'Register with Invitation Link'}
              </Button>
            </CardContent>
          </Card>
        )}

        {USE_MOCK_DB ? (
          <View style={styles.demoSection}>
            <Text style={styles.sectionLabel} maxFontSizeMultiplier={2}>
              Quick Role Preview
            </Text>
            <DemoAccountsCard
              accounts={demoAccounts}
              onQuickLogin={(acc) => {
                void (async () => {
                  await setSession(acc, {
                    accessToken: `mock-access-${acc.id}`,
                    refreshToken: `mock-refresh-${acc.id}`,
                  })
                  router.push(getDashboardRouteForRole(acc.role) as never)
                })()
              }}
            />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 18,
  },
  authBtns: {
    gap: 12,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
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
    borderRadius: radii.sm,
  },
})
