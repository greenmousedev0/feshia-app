import { useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { AlertCircle, ShieldAlert } from 'lucide-react-native'
import { Platform, StyleSheet, Text, View } from 'react-native'
import {
  getDashboardRouteForRole,
  useRegisterInvited,
  useValidateInvitation,
} from '@/api/authApi'
import { USE_MOCK_DB, extract_message } from '@/api/client'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'
import { RegisterInvitedForm, type RegisterValues } from './_components/RegisterInvitedForm'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function RegisterInvitedScreen() {
  const { token = '' } = useLocalSearchParams<{ token?: string }>()
  const router = useRouter()
  const { setSession } = useAuth()
  const validationQuery = useValidateInvitation(token)
  const registerMutation = useRegisterInvited()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const handleSubmit = async (values: RegisterValues) => {
    setSubmitError(null)
    try {
      const session = await registerMutation.mutateAsync({
        token,
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
      })
      await setSession(session.user, {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      })
      router.replace(getDashboardRouteForRole(session.user.role) as never)
    } catch (err) {
      setSubmitError(extract_message(err, 'Unable to complete registration.'))
    }
  }

  return (
    <KeyboardAwareScreen contentStyle={styles.screenContent}>
      <ScreenHeader
        title="Link Your Enquiry"
        description="Single-use advisor link registration connects your new student account to your existing enquiry."
        showBack
      />

      <Card>
        <CardHeader>
          <CardTitle>Complete Student Account</CardTitle>
          <CardDescription>
            {token
              ? 'Complete your details below to link your enquiry.'
              : 'Open your personalized advisor invitation link to continue.'}
          </CardDescription>
        </CardHeader>
        <CardContent style={styles.body}>
          {!token ? (
            <View style={styles.noticeBox}>
              <ShieldAlert size={26} color={colors.warning} />
              <Text style={styles.noticeTitle} maxFontSizeMultiplier={2}>
                Invitation Token Required
              </Text>
              <Text style={styles.noticeText} maxFontSizeMultiplier={2}>
                Ask your FESHIA advisor for your personalized registration link to link your
                enquiry to a student account.
              </Text>
              <View style={styles.actionStack}>
                {USE_MOCK_DB ? (
                  <Button
                    variant="outline"
                    fullWidth
                    accessibilityLabel="Preview sample student invitation for Daniel Boateng"
                    onPress={() =>
                      router.replace({
                        pathname: '/auth/register',
                        params: { token: 'fsh-inv-daniel-2026' },
                      })
                    }
                  >
                    Preview Demo Invitation (Daniel Boateng)
                  </Button>
                ) : null}
                <Button
                  variant={USE_MOCK_DB ? 'ghost' : 'outline'}
                  size="sm"
                  fullWidth
                  style={styles.touchBtn}
                  accessibilityLabel="Return to sign in screen"
                  onPress={() => router.replace('/auth/login')}
                >
                  Return to Sign In
                </Button>
              </View>
            </View>
          ) : validationQuery.isLoading ? (
            <LoadingState label="Validating single-use invitation token..." />
          ) : validationQuery.isError ? (
            <View style={styles.errorBox}>
              <AlertCircle size={26} color={colors.destructive} />
              <Text style={styles.errorText} maxFontSizeMultiplier={2}>
                Could not verify this invitation token. Check your connection and try again.
              </Text>
              <View style={styles.actionStack}>
                <Button
                  variant="outline"
                  size="sm"
                  fullWidth
                  style={styles.touchBtn}
                  accessibilityLabel="Retry invitation validation"
                  onPress={() => validationQuery.refetch()}
                >
                  Retry Verification
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  fullWidth
                  style={styles.touchBtn}
                  accessibilityLabel="Return to sign in screen"
                  onPress={() => router.replace('/auth/login')}
                >
                  Return to Sign In
                </Button>
              </View>
            </View>
          ) : !validationQuery.data?.valid ? (
            <View style={styles.errorBox}>
              <ShieldAlert size={26} color={colors.destructive} />
              <Text style={styles.errorText} maxFontSizeMultiplier={2}>
                {validationQuery.data?.reason ?? 'Invalid invitation'}
              </Text>
              <View style={styles.actionStack}>
                <Button
                  variant="outline"
                  size="sm"
                  fullWidth
                  style={styles.touchBtn}
                  accessibilityLabel="Return to sign in screen"
                  onPress={() => router.replace('/auth/login')}
                >
                  Return to Sign In
                </Button>
                {USE_MOCK_DB ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    fullWidth
                    style={styles.touchBtn}
                    accessibilityLabel="Preview sample valid invitation"
                    onPress={() =>
                      router.replace({
                        pathname: '/auth/register',
                        params: { token: 'fsh-inv-daniel-2026' },
                      })
                    }
                  >
                    Preview Sample Invitation
                  </Button>
                ) : null}
              </View>
            </View>
          ) : (
            <View style={styles.validWrap}>
              {validationQuery.data.hasExistingAccount ? (
                <View style={styles.warningBanner}>
                  <ShieldAlert size={18} color={colors.warning} />
                  <View style={styles.warningCopy}>
                    <Text style={styles.warningText} maxFontSizeMultiplier={2}>
                      An account for {validationQuery.data.enquiry.email} already exists. Sign in
                      instead to access your workspace.
                    </Text>
                    <Button
                      variant="outline"
                      size="sm"
                      fullWidth
                      style={styles.touchBtn}
                      accessibilityLabel="Sign in to existing account"
                      onPress={() => router.replace('/auth/login')}
                    >
                      Sign In Instead
                    </Button>
                  </View>
                </View>
              ) : null}

              <RegisterInvitedForm
                enquiry={validationQuery.data.enquiry}
                isPending={registerMutation.isPending}
                submitError={submitError}
                onSubmit={handleSubmit}
              />
            </View>
          )}
        </CardContent>
      </Card>
    </KeyboardAwareScreen>
  )
}

const styles = StyleSheet.create({
  screenContent: {
    paddingTop: 12,
    paddingBottom: 32,
  },
  body: {
    paddingTop: 4,
  },
  validWrap: {
    gap: 14,
  },
  noticeBox: {
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radii.lg,
    padding: 16,
  },
  noticeTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.foreground,
    textAlign: 'center',
  },
  noticeText: {
    fontSize: 13.5,
    lineHeight: 19.5,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radii.lg,
    padding: 12,
  },
  warningCopy: {
    flex: 1,
    gap: 10,
  },
  warningText: {
    fontSize: 13,
    lineHeight: 18.5,
    fontWeight: '600',
    color: colors.warning,
  },
  errorBox: {
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(220, 38, 38, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.28)',
    borderRadius: radii.lg,
    padding: 16,
  },
  errorText: {
    fontSize: 13.5,
    lineHeight: 19.5,
    fontWeight: '600',
    color: colors.destructive,
    textAlign: 'center',
  },
  actionStack: {
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
})
