import { useRouter } from 'expo-router'
import { ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getDashboardRouteForRole } from '@/api/authApi'
import { mockUsers } from '@/api/mockDb'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'
import { ActiveProfileCard, DemoAccountsCard } from './_components/PortalCards'

export default function PortalScreen() {
  const router = useRouter()
  const { user, isAuthenticated, login, logout } = useAuth()

  const demoAccounts = mockUsers.filter(
    (u, idx, arr) => arr.findIndex((x) => x.role === u.role) === idx,
  )

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          eyebrow="Student & Staff Portal"
          title={isAuthenticated ? 'Your Workspace' : 'FESHIA Portal'}
          description={
            isAuthenticated
              ? 'Switch to your role workspace, inspect notifications, or update your account.'
              : 'Sign in or test any RBAC role workspace with 1-click demo accounts.'
          }
        />

        {isAuthenticated && user ? (
          <ActiveProfileCard user={user} onLogout={logout} />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Sign In or Register</CardTitle>
              <CardDescription>
                Prospective students use their Customer Rep invitation link to link existing enquiries.
              </CardDescription>
            </CardHeader>
            <CardContent style={styles.authBtns}>
              <Button variant="accent" onPress={() => router.push('/auth/login')}>
                Sign In with Email
              </Button>
              <Button
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: '/auth/register',
                    params: { token: 'fsh-inv-daniel-2026' },
                  })
                }
              >
                Use Sample Invitation Link
              </Button>
            </CardContent>
          </Card>
        )}

        <DemoAccountsCard
          accounts={demoAccounts}
          onQuickLogin={(acc) => {
            login(acc)
            router.push(getDashboardRouteForRole(acc.role) as never)
          }}
        />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 16 },
  authBtns: { gap: 10 },
})
