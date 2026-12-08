import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'expo-router'
import { CheckCircle2 } from 'lucide-react-native'
import { StyleSheet, Text, View } from 'react-native'
import { FormInput } from '@/components/forms/FormInput'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { colors, radii } from '@/theme/tokens'

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address'),
})

type ForgotValues = z.infer<typeof forgotSchema>

export default function ForgotPasswordScreen() {
  const router = useRouter()
  const [sentEmail, setSentEmail] = useState<string | null>(null)
  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  })

  return (
    <KeyboardAwareScreen>
      <ScreenHeader
        eyebrow="Account Recovery"
        title="Forgot Password"
        description="Enter your registered email to receive a password reset link."
        showBack
      />

      <Card>
        <CardContent style={styles.body}>
          {sentEmail ? (
            <View style={styles.sentBox}>
              <CheckCircle2 size={32} color={colors.success} />
              <Text style={styles.sentTitle}>Reset Link Dispatched</Text>
              <Text style={styles.sentSub}>
                If an account exists for {sentEmail}, password reset instructions have been sent.
              </Text>
              <Button variant="primary" onPress={() => router.replace('/auth/login')}>
                Back to Sign In
              </Button>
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
              />
              <Button
                variant="accent"
                onPress={() => form.handleSubmit((v) => setSentEmail(v.email))()}
              >
                Send Reset Link
              </Button>
            </View>
          )}
        </CardContent>
      </Card>
    </KeyboardAwareScreen>
  )
}

const styles = StyleSheet.create({
  body: { paddingTop: 14 },
  form: { gap: 14 },
  sentBox: {
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.successBg,
    borderRadius: radii.lg,
    padding: 18,
  },
  sentTitle: { fontSize: 16, fontWeight: '700', color: colors.foreground },
  sentSub: { fontSize: 13, color: colors.mutedForeground, textAlign: 'center' },
})
