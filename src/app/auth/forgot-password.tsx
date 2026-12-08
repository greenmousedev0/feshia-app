import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'expo-router'
import { CheckCircle2 } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { FormInput } from '@/components/forms/FormInput'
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
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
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
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, gap: 14 },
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
