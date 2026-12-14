import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { AlertCircle, CheckCircle2 } from 'lucide-react-native'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import {
  useForgotPassword,
  useResetPassword,
  useVerifyEmail,
} from '@/api/authApi'
import { extract_message } from '@/api/client'
import { FormInput } from '@/components/forms/FormInput'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address'),
})

const resetSchema = z
  .object({
    token: z.string().min(1, 'Reset token is required'),
    newPassword: z.string().min(6, 'Minimum 6 characters'),
    confirmPassword: z.string().min(6, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

const verifySchema = z.object({
  token: z.string().min(1, 'Verification token is required'),
})

type ForgotValues = z.infer<typeof forgotSchema>
type ResetValues = z.infer<typeof resetSchema>
type VerifyValues = z.infer<typeof verifySchema>

type ScreenMode = 'forgot' | 'reset' | 'verify'

export default function ForgotPasswordScreen() {
  const router = useRouter()
  const { token: paramToken = '', mode: paramMode } = useLocalSearchParams<{
    token?: string
    mode?: string
  }>()

  const hasDeepLinkToken = Boolean(paramToken && paramToken.trim().length > 0)
  const [manualMode, setManualMode] = useState<ScreenMode | null>(null)
  const mode: ScreenMode = hasDeepLinkToken
    ? paramMode === 'verify'
      ? 'verify'
      : 'reset'
    : (manualMode ?? (paramMode === 'verify' ? 'verify' : paramMode === 'reset' ? 'reset' : 'forgot'))
  const setMode = setManualMode
  const [sentEmail, setSentEmail] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const forgotMutation = useForgotPassword()
  const resetMutation = useResetPassword()
  const verifyMutation = useVerifyEmail()

  const forgotForm = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  })

  const resetForm = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    mode: 'onTouched',
    defaultValues: {
      token: paramToken,
      newPassword: '',
      confirmPassword: '',
    },
  })

  const verifyForm = useForm<VerifyValues>({
    resolver: zodResolver(verifySchema),
    mode: 'onTouched',
    defaultValues: {
      token: paramToken,
    },
  })

  useEffect(() => {
    if (hasDeepLinkToken) {
      resetForm.setValue('token', paramToken)
      verifyForm.setValue('token', paramToken)
    }
  }, [hasDeepLinkToken, paramToken, resetForm, verifyForm])

  const handleForgotSubmit = async (values: ForgotValues) => {
    setFormError(null)
    try {
      await forgotMutation.mutateAsync({ email: values.email.trim() })
      setSentEmail(values.email.trim())
    } catch (err) {
      setFormError(extract_message(err, 'Unable to process password reset'))
    }
  }

  const handleResetSubmit = async (values: ResetValues) => {
    setFormError(null)
    try {
      const res = await resetMutation.mutateAsync({
        token: values.token.trim(),
        newPassword: values.newPassword,
      })
      setSuccessMessage(res?.message || 'Your password has been reset. You can now sign in.')
    } catch (err) {
      setFormError(extract_message(err, 'Unable to reset password'))
    }
  }

  const handleVerifySubmit = async (values: VerifyValues) => {
    setFormError(null)
    try {
      const res = await verifyMutation.mutateAsync({ token: values.token.trim() })
      setSuccessMessage(res?.message || 'Your email address has been verified.')
    } catch (err) {
      setFormError(extract_message(err, 'Unable to verify email'))
    }
  }

  const headerTitle =
    mode === 'reset'
      ? 'Reset Password'
      : mode === 'verify'
        ? 'Verify Email'
        : 'Forgot Password'

  const headerDescription =
    mode === 'reset'
      ? 'Choose a new password for your FESHIA account.'
      : mode === 'verify'
        ? 'Confirm your email address using your verification token.'
        : 'Enter your registered email to receive a password reset link.'

  const isDone = Boolean(sentEmail || successMessage)

  return (
    <KeyboardAwareScreen contentStyle={styles.screenContent}>
      <ScreenHeader
        title={headerTitle}
        description={headerDescription}
        showBack
      />

      <Card>
        {!isDone ? (
          <CardHeader>
            <CardTitle>
              {mode === 'reset'
                ? 'Set New Password'
                : mode === 'verify'
                  ? 'Email Verification'
                  : 'Reset Your Password'}
            </CardTitle>
            <CardDescription>
              {mode === 'reset'
                ? hasDeepLinkToken
                  ? 'Your reset token has been applied. Enter your new password below.'
                  : 'Enter the reset token from your email along with your new password.'
                : mode === 'verify'
                  ? hasDeepLinkToken
                    ? 'Confirm verification for your FESHIA account.'
                    : 'Paste the verification token from your email.'
                  : 'We will send recovery instructions if an account matches your email address.'}
            </CardDescription>
          </CardHeader>
        ) : null}

        <CardContent style={isDone ? styles.sentBody : styles.formBody}>
          {sentEmail ? (
            <View style={styles.sentBox} accessibilityLiveRegion="polite">
              <CheckCircle2 size={30} color={colors.success} />
              <Text style={styles.sentTitle} maxFontSizeMultiplier={2}>
                Check Your Inbox
              </Text>
              <Text style={styles.sentSub} maxFontSizeMultiplier={2}>
                If an account exists for {sentEmail}, password reset instructions have been sent.
                Check your spam folder if it does not arrive within a few minutes.
              </Text>
              <View style={styles.sentActions}>
                <Button
                  variant="primary"
                  fullWidth
                  accessibilityLabel="Enter password reset token"
                  onPress={() => {
                    setSentEmail(null)
                    setFormError(null)
                    setMode('reset')
                  }}
                >
                  I Have a Reset Token
                </Button>
                <Button
                  variant="outline"
                  fullWidth
                  accessibilityLabel="Back to sign in screen"
                  onPress={() => router.replace('/auth/login')}
                >
                  Back to Sign In
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  fullWidth
                  style={styles.touchBtn}
                  accessibilityLabel="Try a different email address"
                  onPress={() => {
                    setSentEmail(null)
                    setFormError(null)
                    forgotForm.reset({ email: '' })
                  }}
                >
                  Try a Different Email
                </Button>
              </View>
            </View>
          ) : successMessage ? (
            <View style={styles.sentBox} accessibilityLiveRegion="polite">
              <CheckCircle2 size={30} color={colors.success} />
              <Text style={styles.sentTitle} maxFontSizeMultiplier={2}>
                {mode === 'verify' ? 'Email Verified' : 'Password Updated'}
              </Text>
              <Text style={styles.sentSub} maxFontSizeMultiplier={2}>
                {successMessage}
              </Text>
              <View style={styles.sentActions}>
                <Button
                  variant="primary"
                  fullWidth
                  accessibilityLabel="Back to sign in screen"
                  onPress={() => router.replace('/auth/login')}
                >
                  Sign In
                </Button>
              </View>
            </View>
          ) : mode === 'reset' ? (
            <View style={styles.form}>
              {!hasDeepLinkToken ? (
                <FormInput
                  control={resetForm.control}
                  name="token"
                  label="Reset Token"
                  required
                  placeholder="Paste token from email"
                  autoCapitalize="none"
                  returnKeyType="next"
                />
              ) : null}
              <FormInput
                control={resetForm.control}
                name="newPassword"
                label="New Password"
                required
                placeholder="Minimum 6 characters"
                secureTextEntry
                autoComplete="new-password"
                returnKeyType="next"
              />
              <FormInput
                control={resetForm.control}
                name="confirmPassword"
                label="Confirm New Password"
                required
                placeholder="Re-enter your new password"
                secureTextEntry
                autoComplete="new-password"
                returnKeyType="done"
                onSubmitEditing={() => resetForm.handleSubmit(handleResetSubmit)()}
              />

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
                loading={resetMutation.isPending}
                accessibilityLabel="Reset password"
                onPress={() => resetForm.handleSubmit(handleResetSubmit)()}
              >
                Reset Password
              </Button>

              {!hasDeepLinkToken ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Request a new reset link"
                  style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}
                  onPress={() => {
                    setFormError(null)
                    setMode('forgot')
                  }}
                >
                  <Text style={styles.backLinkText} maxFontSizeMultiplier={2}>
                    Need a reset link? Request by email
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to sign in screen"
                style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}
                onPress={() => router.replace('/auth/login')}
              >
                <Text style={styles.backLinkText} maxFontSizeMultiplier={2}>
                  Back to Sign In
                </Text>
              </Pressable>
            </View>
          ) : mode === 'verify' ? (
            <View style={styles.form}>
              {!hasDeepLinkToken ? (
                <FormInput
                  control={verifyForm.control}
                  name="token"
                  label="Verification Token"
                  required
                  placeholder="Paste verification token"
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={() => verifyForm.handleSubmit(handleVerifySubmit)()}
                />
              ) : null}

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
                loading={verifyMutation.isPending}
                accessibilityLabel="Verify email address"
                onPress={() => verifyForm.handleSubmit(handleVerifySubmit)()}
              >
                Verify Email
              </Button>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to sign in screen"
                style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}
                onPress={() => router.replace('/auth/login')}
              >
                <Text style={styles.backLinkText} maxFontSizeMultiplier={2}>
                  Back to Sign In
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.form}>
              <FormInput
                control={forgotForm.control}
                name="email"
                label="Registered Email"
                required
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                returnKeyType="done"
                onSubmitEditing={() => forgotForm.handleSubmit(handleForgotSubmit)()}
              />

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
                loading={forgotMutation.isPending}
                accessibilityLabel="Send password reset link"
                onPress={() => forgotForm.handleSubmit(handleForgotSubmit)()}
              >
                Send Reset Link
              </Button>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Already have a reset token? Enter it here"
                style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}
                onPress={() => {
                  setFormError(null)
                  setMode('reset')
                }}
              >
                <Text style={styles.accentLinkText} maxFontSizeMultiplier={2}>
                  Already have a reset token?
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to sign in screen"
                style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}
                onPress={() => router.replace('/auth/login')}
              >
                <Text style={styles.backLinkText} maxFontSizeMultiplier={2}>
                  Back to Sign In
                </Text>
              </Pressable>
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
  formBody: {
    paddingTop: 4,
  },
  sentBody: {
    paddingTop: 18,
  },
  form: {
    gap: 14,
  },
  sentBox: {
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.lg,
    padding: 18,
  },
  sentTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.foreground,
    textAlign: 'center',
  },
  sentSub: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  sentActions: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  touchBtn: {
    minHeight: MIN_TAP,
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
  backLink: {
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  backLinkText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  accentLinkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  pressed: {
    opacity: 0.85,
  },
})
