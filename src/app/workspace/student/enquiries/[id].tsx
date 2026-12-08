import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocalSearchParams } from 'expo-router'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePostStudentFollowUp, useStudentEnquiryDetail } from '@/api/studentApi'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

const followUpSchema = z.object({
  message: z.string().min(3, 'Enter a follow-up message for your advisor'),
})

type FollowUpValues = z.infer<typeof followUpSchema>

export default function StudentEnquiryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { user } = useAuth()
  const detailQuery = useStudentEnquiryDetail(user?.id ?? '', id ?? '')
  const followUpMutation = usePostStudentFollowUp(user?.id ?? '', id ?? '')

  const form = useForm<FollowUpValues>({
    resolver: zodResolver(followUpSchema),
    defaultValues: { message: '' },
  })

  const handleFollowUp = async (values: FollowUpValues) => {
    try {
      await followUpMutation.mutateAsync(values.message.trim())
      form.reset({ message: '' })
      Alert.alert('Sent', 'Your follow-up message has been logged for your advisor.')
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to send follow-up')
    }
  }

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <ScreenHeader eyebrow="Student Enquiry" title="Enquiry Status" showBack />

          {detailQuery.isLoading ? (
            <LoadingState label="Loading enquiry updates..." />
          ) : detailQuery.isError || !detailQuery.data ? (
            <EmptyState
              title="Enquiry Unavailable"
              description="This enquiry was not found or belongs to another account."
            />
          ) : (
            <>
              <Card>
                <CardContent style={styles.summary}>
                  <View style={styles.topRow}>
                    <Badge variant="outline">{detailQuery.data.enquiry.referenceNumber}</Badge>
                    <StatusBadge status={detailQuery.data.enquiry.studentFacingStatus} />
                  </View>
                  <Text style={styles.uniTitle}>
                    {detailQuery.data.enquiry.universityName ??
                      detailQuery.data.enquiry.destinationCountry}
                  </Text>
                  <Text style={styles.sub}>{detailQuery.data.enquiry.programmeInterest}</Text>
                  <Text style={styles.sub}>
                    Level: {detailQuery.data.enquiry.studyLevel} · Intake:{' '}
                    {detailQuery.data.enquiry.intake ?? 'Flexible'}
                  </Text>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>External Updates Timeline</CardTitle>
                </CardHeader>
                <CardContent style={styles.timeline}>
                  {detailQuery.data.activities.length === 0 ? (
                    <Text style={styles.sub}>No external updates recorded yet.</Text>
                  ) : (
                    detailQuery.data.activities.map((act) => (
                      <View key={act.id} style={styles.actBox}>
                        <View style={styles.topRow}>
                          <Badge variant="secondary">{act.type}</Badge>
                          <Text style={styles.date}>{formatDateTime(act.createdAt)}</Text>
                        </View>
                        <Text style={styles.actNotes}>{act.notes}</Text>
                      </View>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Send Follow-Up Note</CardTitle>
                </CardHeader>
                <CardContent style={styles.followForm}>
                  <FormTextArea
                    control={form.control}
                    name="message"
                    label="Message to Advisor"
                    required
                    placeholder="Ask a question or upload an update note..."
                  />
                  <Button
                    variant="accent"
                    loading={followUpMutation.isPending}
                    onPress={() => form.handleSubmit(handleFollowUp)()}
                  >
                    Send Follow-Up
                  </Button>
                </CardContent>
              </Card>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  summary: { paddingTop: 14, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  uniTitle: { fontSize: 16, fontWeight: '700', color: colors.foreground },
  sub: { fontSize: 13, color: colors.mutedForeground },
  timeline: { gap: 10 },
  actBox: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 6 },
  date: { fontSize: 11, color: colors.mutedForeground },
  actNotes: { fontSize: 13, lineHeight: 18, color: colors.foreground },
  followForm: { gap: 12 },
})
