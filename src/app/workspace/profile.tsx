import { useEffect, useState } from 'react'
import { Alert, ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useUpdateAccountProfile } from '@/api/notificationsApi'
import { useStudentProfile, useUpdateStudentProfile } from '@/api/studentApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

export default function WorkspaceProfileScreen() {
  const { user, login } = useAuth()
  const isStudent = user?.role === 'REGISTERED_STUDENT'
  const accountMutation = useUpdateAccountProfile()
  const studentProfileQuery = useStudentProfile(isStudent ? user.id : '')
  const studentMutation = useUpdateStudentProfile(user?.id ?? '')

  const [name, setName] = useState(user?.name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [educationLevel, setEducationLevel] = useState('')
  const [studyInterest, setStudyInterest] = useState('')

  useEffect(() => {
    if (user) {
      setName(user.name)
      setPhone(user.phone)
    }
  }, [user])

  useEffect(() => {
    if (studentProfileQuery.data?.profile) {
      setEducationLevel(studentProfileQuery.data.profile.educationLevel)
      setStudyInterest(studentProfileQuery.data.profile.studyInterest)
    }
  }, [studentProfileQuery.data])

  const saveAccount = async () => {
    if (!user) return
    try {
      const updated = await accountMutation.mutateAsync({ userId: user.id, name, phone })
      if (isStudent) {
        await studentMutation.mutateAsync({ name, phone, educationLevel, studyInterest })
      }
      login(updated)
      Alert.alert('Saved', 'Your profile details have been updated.')
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not update profile')
    }
  }

  return (
    <RoleGuard
      allowedRoles={[
        'REGISTERED_STUDENT',
        'CUSTOMER_REP',
        'APPLICATION_ADMIN',
        'ARTICLE_ADMIN',
        'SUPER_ADMIN',
      ]}
    >
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader eyebrow={user?.role} title="Account Profile" showBack />

          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
            </CardHeader>
            <CardContent style={styles.form}>
              <FormField label="Full Name">
                <Input value={name} onChangeText={setName} />
              </FormField>
              <FormField label="Email Address">
                <Input value={user?.email ?? ''} editable={false} />
              </FormField>
              <FormField label="Phone Number">
                <Input value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              </FormField>

              {isStudent ? (
                <>
                  <FormField label="Education Level">
                    <Input value={educationLevel} onChangeText={setEducationLevel} />
                  </FormField>
                  <FormField label="Study Interest">
                    <Input value={studyInterest} onChangeText={setStudyInterest} />
                  </FormField>
                </>
              ) : null}

              <Button
                variant="accent"
                loading={accountMutation.isPending || studentMutation.isPending}
                onPress={saveAccount}
              >
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, gap: 14 },
  form: { gap: 12 },
})
