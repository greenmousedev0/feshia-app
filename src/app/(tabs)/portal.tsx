import { useRouter } from 'expo-router'
import { Link2, LogIn } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLogout } from '@/api/authApi'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'
import { ActiveProfileCard } from './_components/PortalCards'

export default function PortalScreen() {
  const router = useRouter()
  const { user, isAuthenticated } = useAuth()
  const logoutMutation = useLogout()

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
                accessibilityLabel="Register with your advisor invitation link"
                icon={<Link2 size={16} color={colors.foreground} />}
                onPress={() => router.push('/auth/register')}
              >
                Register with Invitation Link
              </Button>
            </CardContent>
          </Card>
        )}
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
})
