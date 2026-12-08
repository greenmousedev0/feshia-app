import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'expo-router'
import { KeyRound } from 'lucide-react-native'
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getDashboardRouteForRole, useLogin } from '@/api/authApi'
import { mockUsers } from '@/api/mockDb'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(4, 'Password is required'),
})

type LoginValues = z.infer<typeof loginSchema>

export default function LoginScreen() {
  const router = useRouter()
  const { login } = useAuth()
  const loginMutation = useLogin()

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const handleLogin = async (values: LoginValues) => {
    try {
      const user = await loginMutation.mutateAsync(values)
      login(user)
      router.replace(getDashboardRouteForRole(user.role) as never)
    } catch (err) {
      Alert.alert('Sign In Failed', err instanceof Error ? err.message : 'Login failed')
    }
  }

  const quickLogin = (email: string) => {
    const user = mockUsers.find((u) => u.email === email)
    if (!user) return
    login(user)
    router.replace(getDashboardRouteForRole(user.role) as never)
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          eyebrow="FESHIA Authentication"
          title="Sign In"
          description="Access your Student Portal or FESHIA Administrative Workspace."
          showBack
        />

        <Card>
          <CardHeader>
            <CardTitle>Account Credentials</CardTitle>
            <CardDescription>Use your registered email or choose a demo role below.</CardDescription>
          </CardHeader>
          <CardContent style={styles.form}>
            <Controller
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormField label="Email Address" required error={form.formState.errors.email?.message}>
                  <Input
                    placeholder="you@feshia.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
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
                <FormField label="Password" required error={form.formState.errors.password?.message}>
                  <Input
                    placeholder="••••••••"
                    secureTextEntry
                    value={field.value}
                    onChangeText={field.onChange}
                  />
                </FormField>
              )}
            />

            <View style={styles.linksRow}>
              <Pressable onPress={() => router.push('/auth/forgot-password')}>
                <Text style={styles.accentLink}>Forgot password?</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/auth/register',
                    params: { token: 'fsh-inv-daniel-2026' },
                  })
                }
              >
                <Text style={styles.mutedLink}>Have an invitation link?</Text>
              </Pressable>
            </View>

            <Button
              variant="accent"
              loading={loginMutation.isPending}
              onPress={() => form.handleSubmit(handleLogin)()}
            >
              Sign In
            </Button>
          </CardContent>
        </Card>

        <Card style={styles.demoCard}>
          <CardHeader>
            <View style={styles.demoTitleRow}>
              <KeyRound size={17} color="#F472B6" />
              <CardTitle style={styles.demoTitle}>Demo Role Accounts (1-Click)</CardTitle>
            </View>
          </CardHeader>
          <CardContent style={styles.demoList}>
            {mockUsers
              .filter((u, idx, arr) => arr.findIndex((x) => x.role === u.role) === idx)
              .map((u) => (
                <Pressable key={u.id} style={styles.demoRow} onPress={() => quickLogin(u.email)}>
                  <View style={styles.demoInfo}>
                    <Text style={styles.demoName}>{u.name}</Text>
                    <Text style={styles.demoEmail}>{u.email}</Text>
                  </View>
                  <Badge variant="accent">{u.role}</Badge>
                </Pressable>
              ))}
          </CardContent>
        </Card>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 16 },
  form: { gap: 14 },
  linksRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  accentLink: { fontSize: 12.5, fontWeight: '600', color: colors.accent },
  mutedLink: { fontSize: 12.5, color: colors.mutedForeground },
  demoCard: { backgroundColor: colors.primary, borderColor: colors.primary },
  demoTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  demoTitle: { color: '#FFFFFF' },
  demoList: { gap: 8 },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: radii.lg,
    padding: 12,
    gap: 8,
  },
  demoInfo: { flex: 1, gap: 2 },
  demoName: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
  demoEmail: { fontSize: 11.5, color: '#CBD5E1' },
})
