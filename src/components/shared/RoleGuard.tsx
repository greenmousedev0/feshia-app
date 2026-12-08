import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { UserRole } from '@/api/types'
import { getDashboardRouteForRole } from '@/api/authApi'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/StateViews'

export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[]
  children: ReactNode
}) {
  const { user, isAuthenticated } = useAuth()
  const router = useRouter()

  if (!isAuthenticated || !user) {
    return (
      <View style={styles.container}>
        <EmptyState
          title="Sign In Required"
          description="Please sign in to access this FESHIA workspace."
          action={
            <Button variant="accent" onPress={() => router.replace('/auth/login')}>
              Go to Sign In
            </Button>
          }
        />
      </View>
    )
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <View style={styles.container}>
        <EmptyState
          title="Workspace Access Restricted"
          description={`Signed in as ${user.role}. You do not have permission to open this workspace.`}
          action={
            <Button
              variant="primary"
              onPress={() => router.replace(getDashboardRouteForRole(user.role) as never)}
            >
              Open My Dashboard
            </Button>
          }
        />
      </View>
    )
  }

  return <>{children}</>
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    padding: 20,
  },
})
