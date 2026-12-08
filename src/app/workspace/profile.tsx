import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Alert, ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useUpdateAccountProfile } from '@/api/notificationsApi'
import { useStudentProfile, useUpdateStudentProfile } from '@/api/studentApi'
import { FormInput } from '@/components/forms/FormInput'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

const profileSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email(),
  phone: z.string().min(6, 'Phone number is required'),
  educationLevel: z.string().optional(),
  studyInterest: z.string().optional(),
})

type ProfileValues = z.infer<typeof profileSchema>

export default function WorkspaceProfileScreen() {
  const { user, login } = useAuth()
  const isStudent = user?.role === 'REGISTERED_STUDENT'
  const accountMutation = useUpdateAccountProfile()
  const studentProfileQuery = useStudentProfile(isStudent ? user.id : '')
  const studentMutation = useUpdateStudentProfile(user?.id ?? '')

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      educationLevel: '',
      studyInterest: '',
    },
  })

  useEffect(() => {
    if (user) {
      form.reset({
        name: user.name,
        email: user.email,
        phone: user.phone,
        educationLevel: studentProfileQuery.data?.profile?.educationLevel ?? '',
        studyInterest: studentProfileQuery.data?.profile?.studyInterest ?? '',
      })
    }
  }, [user, studentProfileQuery.data, form])

  const onSave = async (values: ProfileValues) => {
    if (!user) return
    try {
      const updated = await accountMutation.mutateAsync({
        userId: user.id,
        name: values.name,
        phone: values.phone,
      })
      if (isStudent) {
        await studentMutation.mutateAsync({
          name: values.name,
          phone: values.phone,
          educationLevel: values.educationLevel ?? '',
          studyInterest: values.studyInterest ?? '',
        })
      }
      login(updated)
      Alert.alert('Saved', 'Your profile details have been updated.')
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not update profile')
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <ScreenHeader eyebrow={user?.role} title="Account Profile" showBack />

        <Card>
          <CardHeader>
            <CardTitle>Personal Details</CardTitle>
          </CardHeader>
          <CardContent style={styles.form}>
            <FormInput control={form.control} name="name" label="Full Name" required />
            <FormInput control={form.control} name="email" label="Email Address" editable={false} />
            <FormInput
              control={form.control}
              name="phone"
              label="Phone Number"
              required
              keyboardType="phone-pad"
            />

            {isStudent ? (
              <>
                <FormInput control={form.control} name="educationLevel" label="Education Level" />
                <FormInput control={form.control} name="studyInterest" label="Study Interest" />
              </>
            ) : null}

            <Button
              variant="accent"
              loading={accountMutation.isPending || studentMutation.isPending}
              onPress={() => form.handleSubmit(onSave)()}
            >
              Save Changes
            </Button>
          </CardContent>
        </Card>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, gap: 14 },
  form: { gap: 12 },
})
