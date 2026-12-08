import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'expo-router'
import { CheckCircle2 } from 'lucide-react-native'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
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

type ForgotValues = z.infer<typeof forgotSchema>

export default function ForgotPasswordScreen() {
  const router = useRouter()
  const [sentEmail, setSentEmail] = useState<string | null>(null)
  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  })

  const handleSubmit = (values: ForgotValues) => {
    setSentEmail(values.email.trim())
  }

  return (
    <KeyboardAwareScreen contentStyle={styles.screenContent}>
      <ScreenHeader
        title="Forgot Password"
        description="Enter your registered email to receive a password reset link."
        showBack
      />

      <Card>
        {!sentEmail ? (
          <CardHeader>
            <CardTitle>Reset Your Password</CardTitle>
            <CardDescription>
              We will send recovery instructions if an account matches your email address.
            </CardDescription>
          </CardHeader>
        ) : null}

        <CardContent style={sentEmail ? styles.sentBody : styles.formBody}>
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
                  accessibilityLabel="Back to sign in screen"
                  onPress={() => router.replace('/auth/login')}
                >
                  Back to Sign In
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  fullWidth
                  style={styles.touchBtn}
                  accessibilityLabel="Try a different email address"
                  onPress={() => {
                    setSentEmail(null)
                    form.reset({ email: '' })
                  }}
                >
                  Try a Different Email
                </Button>
              </View>
            </View>
          ) : (
            <View style={styles.form}>
              <FormInput
                control={form.control}
                name="email"
                label="Registered Email"
                required
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                returnKeyType="done"
                onSubmitEditing={() => form.handleSubmit(handleSubmit)()}
              />
              <Button
                variant="accent"
                fullWidth
                accessibilityLabel="Send password reset link"
                onPress={() => form.handleSubmit(handleSubmit)()}
              >
                Send Reset Link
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
  pressed: {
    opacity: 0.85,
  },
})
