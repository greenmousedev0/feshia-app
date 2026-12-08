import { useLocalSearchParams, useRouter } from 'expo-router'
import { ShieldAlert } from 'lucide-react-native'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRegisterInvited, useValidateInvitation } from '@/api/authApi'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'
import { RegisterInvitedForm, type RegisterValues } from './_components/RegisterInvitedForm'

export default function RegisterInvitedScreen() {
  const { token = '' } = useLocalSearchParams<{ token?: string }>()
  const router = useRouter()
  const { login } = useAuth()
  const validationQuery = useValidateInvitation(token)
  const registerMutation = useRegisterInvited()

  const handleSubmit = async (values: RegisterValues) => {
    try {
      const user = await registerMutation.mutateAsync({ token, ...values })
      login(user)
      router.replace('/workspace/student')
    } catch (err) {
      Alert.alert('Registration Failed', err instanceof Error ? err.message : 'Unable to register')
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          eyebrow="Invited Registration"
          title="Link Your Enquiry"
          description="Single-use advisor link registration atomically connects your new student account to your existing enquiry."
          showBack
        />

        <Card>
          <CardHeader>
            <CardTitle>Complete Student Account</CardTitle>
            <CardDescription>Token: {token || 'None provided'}</CardDescription>
          </CardHeader>
          <CardContent style={styles.body}>
            {!token ? (
              <View style={styles.noticeBox}>
                <ShieldAlert size={28} color={colors.warning} />
                <Text style={styles.noticeText}>
                  A personalized invitation token is required to register and link an enquiry.
                </Text>
                <Button
                  variant="outline"
                  onPress={() =>
                    router.replace({
                      pathname: '/auth/register',
                      params: { token: 'fsh-inv-daniel-2026' },
                    })
                  }
                >
                  Preview Demo Invitation (Daniel Boateng)
                </Button>
              </View>
            ) : validationQuery.isLoading ? (
              <LoadingState label="Validating single-use invitation token..." />
            ) : !validationQuery.data?.valid ? (
              <View style={styles.errorBox}>
                <ShieldAlert size={26} color={colors.destructive} />
                <Text style={styles.errorText}>
                  {validationQuery.data?.reason ?? 'Invalid invitation'}
                </Text>
                <Button variant="outline" size="sm" onPress={() => router.replace('/auth/login')}>
                  Return to Sign In
                </Button>
              </View>
            ) : (
              <RegisterInvitedForm
                enquiry={validationQuery.data.enquiry}
                isPending={registerMutation.isPending}
                onSubmit={handleSubmit}
              />
            )}
          </CardContent>
        </Card>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  body: { paddingTop: 4 },
  noticeBox: { alignItems: 'center', gap: 12, paddingVertical: 16 },
  noticeText: { fontSize: 13, color: colors.mutedForeground, textAlign: 'center' },
  errorBox: {
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF2F2',
    borderRadius: radii.lg,
    padding: 16,
  },
  errorText: { fontSize: 13, fontWeight: '600', color: colors.destructive, textAlign: 'center' },
})
