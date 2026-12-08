import { useState } from 'react'
import { useRouter } from 'expo-router'
import { CheckCircle2 } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { ScreenHeader } from '@/components/ui/StateViews'
import { colors, radii } from '@/theme/tokens'

export default function ForgotPasswordScreen() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)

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
            {sent ? (
              <View style={styles.sentBox}>
                <CheckCircle2 size={32} color={colors.success} />
                <Text style={styles.sentTitle}>Reset Link Dispatched</Text>
                <Text style={styles.sentSub}>
                  If an account exists for {email}, password reset instructions have been sent.
                </Text>
                <Button variant="primary" onPress={() => router.replace('/auth/login')}>
                  Back to Sign In
                </Button>
              </View>
            ) : (
              <View style={styles.form}>
                <FormField label="Registered Email">
                  <Input
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                  />
                </FormField>
                <Button
                  variant="accent"
                  disabled={!email.includes('@')}
                  onPress={() => setSent(true)}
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
