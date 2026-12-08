import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocalSearchParams } from 'expo-router'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useAddApplicationActivity,
  useApplicationDetail,
  useUpdateApplicationStatus,
} from '@/api/applicationsApi'
import type { ApplicationProcessingStatus } from '@/api/types'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { SelectModal } from '@/components/ui/SelectModal'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

const noteSchema = z.object({
  notes: z.string().min(3, 'Enter an admission update note'),
})

type NoteValues = z.infer<typeof noteSchema>

const STAGES: { label: string; value: ApplicationProcessingStatus }[] = [
  { label: 'Handover Accepted', value: 'Handover Accepted' },
  { label: 'Initial Consultation', value: 'Initial Consultation' },
  { label: 'Documents Requested', value: 'Documents Requested' },
  { label: 'Documents Received', value: 'Documents Received' },
  { label: 'Application Preparation', value: 'Application Preparation' },
  { label: 'Application Submitted', value: 'Application Submitted' },
  { label: 'Awaiting University Decision', value: 'Awaiting University Decision' },
  { label: 'Offer Received', value: 'Offer Received' },
  { label: 'Additional Requirements Pending', value: 'Additional Requirements Pending' },
  { label: 'Visa Guidance', value: 'Visa Guidance' },
  { label: 'Admission Completed', value: 'Admission Completed' },
  { label: 'Not Proceeding', value: 'Not Proceeding' },
  { label: 'Closed', value: 'Closed' },
]

export default function ApplicationDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const { user } = useAuth()
  const detailQuery = useApplicationDetail(id)
  const updateStatus = useUpdateApplicationStatus(id)
  const addActivity = useAddApplicationActivity(id, detailQuery.data?.enquiry.id ?? '')

  const form = useForm<NoteValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: { notes: '' },
  })

  if (detailQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading application record..." />
      </SafeAreaView>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.padded}>
          <ScreenHeader title="Application" showBack />
          <EmptyState title="Record Not Found" description="Application record unavailable." />
        </View>
      </SafeAreaView>
    )
  }

  const { application, enquiry, activities } = detailQuery.data

  const handlePostNote = async (values: NoteValues) => {
    if (!user) return
    await addActivity.mutateAsync({
      type: 'NOTE',
      notes: values.notes.trim(),
      isInternal: false,
      adminId: user.id,
      adminName: user.name,
    })
    form.reset({ notes: '' })
  }

  return (
    <RoleGuard allowedRoles={['APPLICATION_ADMIN', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <ScreenHeader eyebrow={enquiry.referenceNumber} title={enquiry.fullName} showBack />

          <Card>
            <CardContent style={styles.body}>
              <StatusBadge status={application.processingStatus} />
              <Text style={styles.meta}>
                {enquiry.universityName ?? enquiry.destinationCountry} · {enquiry.programmeInterest}
              </Text>
              <Text style={styles.sub}>Owner: {application.ownerAdminName}</Text>

              <FormField label="Processing Stage (13 Stages)">
                <SelectModal
                  title="Update Processing Stage"
                  value={application.processingStatus}
                  options={STAGES}
                  onValueChange={async (val) => {
                    if (!user) return
                    await updateStatus.mutateAsync({
                      processingStatus: val as ApplicationProcessingStatus,
                      adminId: user.id,
                      adminName: user.name,
                    })
                    Alert.alert('Updated', `Stage set to ${val}`)
                  }}
                />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Log Admission Update</CardTitle>
            </CardHeader>
            <CardContent style={styles.form}>
              <FormTextArea
                control={form.control}
                name="notes"
                label="Student-Visible Note"
                required
                placeholder="Record document checklist, CAS status, or visa note..."
              />
              <Button
                variant="accent"
                loading={addActivity.isPending}
                onPress={() => form.handleSubmit(handlePostNote)()}
              >
                Post Student-Visible Update
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity Timeline</CardTitle>
            </CardHeader>
            <CardContent style={styles.list}>
              {activities.map((a) => (
                <View key={a.id} style={styles.actBox}>
                  <View style={styles.topRow}>
                    <Badge variant="outline">{a.type}</Badge>
                    <Text style={styles.date}>{formatDateTime(a.createdAt)}</Text>
                  </View>
                  <Text style={styles.actText}>{a.notes}</Text>
                </View>
              ))}
            </CardContent>
          </Card>
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, padding: 16 },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  body: { paddingTop: 14, gap: 10 },
  meta: { fontSize: 14, fontWeight: '700', color: colors.foreground },
  sub: { fontSize: 12.5, color: colors.mutedForeground },
  form: { gap: 10 },
  list: { gap: 8 },
  actBox: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, gap: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { fontSize: 11, color: colors.mutedForeground },
  actText: { fontSize: 12.5, color: colors.foreground },
})
