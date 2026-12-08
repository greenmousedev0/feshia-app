import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { CheckCircle2, ShieldAlert } from 'lucide-react-native'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRegisterInvited, useValidateInvitation } from '@/api/authApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(6, 'Phone number is required'),
  password: z.string().min(6, 'Minimum 6 characters'),
})

type RegisterValues = z.infer<typeof registerSchema>

export default function RegisterInvitedScreen() {
  const { token = '' } = useLocalSearchParams<{ token?: string }>()
  const router = useRouter()
  const { login } = useAuth()
  const validationQuery = useValidateInvitation(token)
  const registerMutation = useRegisterInvited()

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', phone: '', password: '' },
  })

  useEffect(() => {
    if (validationQuery.data?.valid) {
      form.reset({
        fullName: validationQuery.data.enquiry.fullName,
        email: validationQuery.data.enquiry.email,
        phone: '',
        password: '',
      })
    }
  }, [validationQuery.data, form])

  const onSubmit = async (values: RegisterValues) => {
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
              <View style={styles.form}>
                <View style={styles.verifiedBox}>
                  <View style={styles.verifiedTop}>
                    <CheckCircle2 size={16} color={colors.success} />
                    <Text style={styles.verifiedTitle}>Verified Enquiry Linked</Text>
                  </View>
                  <View style={styles.verifiedMeta}>
                    <Badge variant="outline">{validationQuery.data.enquiry.referenceNumber}</Badge>
                    <Text style={styles.verifiedSub}>
                      {validationQuery.data.enquiry.universityName ??
                        validationQuery.data.enquiry.destinationCountry}
                    </Text>
                  </View>
                </View>

                <Controller
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormField
                      label="Full Name"
                      required
                      error={form.formState.errors.fullName?.message}
                    >
                      <Input value={field.value} onChangeText={field.onChange} />
                    </FormField>
                  )}
                />

                <Controller
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormField label="Email Address" required error={form.formState.errors.email?.message}>
                      <Input value={field.value} editable={false} style={styles.readOnlyInput} />
                    </FormField>
                  )}
                />

                <Controller
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormField
                      label="Phone Number"
                      required
                      error={form.formState.errors.phone?.message}
                    >
                      <Input
                        placeholder="+233 244 551 902"
                        keyboardType="phone-pad"
                        value={field.value}
                        onChangeText={field.onChange}
                      />
                    </FormField>
                  )}
                />

                <Controller
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormField
                      label="Create Password"
                      required
                      error={form.formState.errors.password?.message}
                    >
                      <Input
                        placeholder="Minimum 6 characters"
                        secureTextEntry
                        value={field.value}
                        onChangeText={field.onChange}
                      />
                    </FormField>
                  )}
                />

                <Button
                  variant="accent"
                  loading={registerMutation.isPending}
                  onPress={() => form.handleSubmit(onSubmit)()}
                >
                  Create Account & Link Enquiry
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
  form: { gap: 14 },
  verifiedBox: {
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.lg,
    padding: 12,
    gap: 6,
  },
  verifiedTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  verifiedTitle: { fontSize: 13, fontWeight: '700', color: colors.success },
  verifiedMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  verifiedSub: { fontSize: 12.5, color: colors.foreground },
  readOnlyInput: { backgroundColor: colors.secondary },
})
