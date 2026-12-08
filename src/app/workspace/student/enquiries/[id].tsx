import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocalSearchParams } from 'expo-router'
import { CheckCircle2, Circle, Clock } from 'lucide-react-native'
import { Alert, Platform, StyleSheet, Text, View } from 'react-native'
import { usePostStudentFollowUp, useStudentEnquiryDetail } from '@/api/studentApi'
import type { ActivityType } from '@/api/types'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate, formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const followUpSchema = z.object({
  message: z.string().min(3, 'Enter a follow-up message for your advisor'),
})

type FollowUpValues = z.infer<typeof followUpSchema>

const JOURNEY_MILESTONES = [
  'Enquiry Received',
  'Advisor Review',
  'Documents & Prep',
  'Decision & Offer',
  'Visa & Enrolment',
] as const

function resolveMilestoneIndex(status: string): { index: number; isClosed: boolean } {
  const s = status.toLowerCase()
  if (s.includes('not proceeding') || s === 'closed') {
    return { index: -1, isClosed: true }
  }
  if (s.includes('visa') || s.includes('admission completed')) {
    return { index: 4, isClosed: false }
  }
  if (s.includes('awaiting') || s.includes('offer') || s.includes('additional requirements')) {
    return { index: 3, isClosed: false }
  }
  if (
    s.includes('documents') ||
    s.includes('application preparation') ||
    s.includes('application submitted')
  ) {
    return { index: 2, isClosed: false }
  }
  if (
    s.includes('advisor contacted') ||
    s.includes('qualified') ||
    s.includes('application review') ||
    s.includes('handover accepted') ||
    s.includes('initial consultation')
  ) {
    return { index: 1, isClosed: false }
  }
  return { index: 0, isClosed: false }
}

function formatActivityLabel(type: ActivityType): string {
  switch (type) {
    case 'STUDENT_FOLLOWUP':
      return 'Your Follow-Up'
    case 'CALL':
      return 'Advisor Call'
    case 'EMAIL':
      return 'Advisor Email'
    case 'MEETING':
      return 'Consultation'
    case 'STATUS_CHANGE':
      return 'Stage Update'
    case 'NOTE':
      return 'Advisor Note'
  }
}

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

  const enquiry = detailQuery.data?.enquiry
  const activities = detailQuery.data?.activities ?? []
  const milestone = enquiry ? resolveMilestoneIndex(enquiry.studentFacingStatus) : null

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <KeyboardAwareScreen>
        <ScreenHeader
          title="Enquiry Status"
          description="Follow your admissions progress and exchange updates with your advisor."
          showBack
        />

        {detailQuery.isLoading ? (
          <LoadingState label="Loading enquiry updates..." />
        ) : detailQuery.isError || !enquiry ? (
          <EmptyState
            title="Enquiry Unavailable"
            description="This enquiry was not found or belongs to another account."
            action={
              <Button
                variant="accent"
                size="sm"
                style={styles.touchBtn}
                accessibilityLabel="Retry loading enquiry status"
                onPress={() => detailQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : (
          <>
            <Card>
              <CardContent style={styles.summary}>
                <View style={styles.topRow}>
                  <Badge variant="outline">{enquiry.referenceNumber}</Badge>
                  <StatusBadge status={enquiry.studentFacingStatus} />
                </View>
                <Text maxFontSizeMultiplier={2} style={styles.uniTitle}>
                  {enquiry.universityName ?? enquiry.destinationCountry}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.programme}>
                  {enquiry.programmeInterest}
                </Text>

                <View style={styles.metaGrid}>
                  <MetaItem label="Study Level" value={enquiry.studyLevel} />
                  <MetaItem label="Target Intake" value={enquiry.intake ?? 'Flexible'} />
                  <MetaItem
                    label="Assigned Advisor"
                    value={enquiry.assignedRepName ?? 'Pending assignment'}
                  />
                  <MetaItem label="Submitted" value={formatDate(enquiry.createdAt)} />
                </View>
              </CardContent>
            </Card>

            {milestone ? (
              <Card>
                <CardHeader>
                  <View style={styles.topRow}>
                    <CardTitle>Admissions Journey</CardTitle>
                    <Text maxFontSizeMultiplier={2} style={styles.stageStepText}>
                      {milestone.isClosed
                        ? enquiry.studentFacingStatus
                        : `Step ${milestone.index + 1} of ${JOURNEY_MILESTONES.length}`}
                    </Text>
                  </View>
                </CardHeader>
                <CardContent style={styles.milestoneList}>
                  {JOURNEY_MILESTONES.map((step, idx) => {
                    const completed = !milestone.isClosed && idx < milestone.index
                    const current = !milestone.isClosed && idx === milestone.index
                    return (
                      <View
                        key={step}
                        style={[
                          styles.milestoneRow,
                          current && styles.milestoneRowCurrent,
                        ]}
                      >
                        {completed ? (
                          <CheckCircle2 size={18} color={colors.success} />
                        ) : current ? (
                          <Clock size={18} color={colors.accent} />
                        ) : (
                          <Circle size={18} color={colors.input} />
                        )}
                        <View style={styles.milestoneBody}>
                          <Text
                            maxFontSizeMultiplier={2}
                            style={[
                              styles.milestoneLabel,
                              completed && styles.milestoneDoneText,
                              current && styles.milestoneCurrentText,
                            ]}
                          >
                            {step}
                          </Text>
                          {current ? (
                            <Text maxFontSizeMultiplier={2} style={styles.milestoneActiveSub}>
                              Current stage: {enquiry.studentFacingStatus}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    )
                  })}
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <View style={styles.topRow}>
                  <CardTitle>Advisor Updates Timeline</CardTitle>
                  <Text maxFontSizeMultiplier={2} style={styles.stageStepText}>
                    {activities.length} {activities.length === 1 ? 'update' : 'updates'}
                  </Text>
                </View>
              </CardHeader>
              <CardContent style={styles.timeline}>
                {activities.length === 0 ? (
                  <View style={styles.emptyTimeline}>
                    <Text maxFontSizeMultiplier={2} style={styles.emptyTimelineTitle}>
                      No updates posted yet
                    </Text>
                    <Text maxFontSizeMultiplier={2} style={styles.sub}>
                      Your advisor will log call summaries and application milestones here.
                    </Text>
                  </View>
                ) : (
                  activities.map((act) => (
                    <View key={act.id} style={styles.actBox}>
                      <View style={styles.topRow}>
                        <Badge variant={act.type === 'STUDENT_FOLLOWUP' ? 'secondary' : 'outline'}>
                          {formatActivityLabel(act.type)}
                        </Badge>
                        <Text maxFontSizeMultiplier={2} style={styles.date}>
                          {formatDateTime(act.createdAt)}
                        </Text>
                      </View>
                      {act.adminName ? (
                        <Text maxFontSizeMultiplier={2} style={styles.authorLine}>
                          From {act.adminName}
                        </Text>
                      ) : null}
                      <Text maxFontSizeMultiplier={2} style={styles.actNotes}>
                        {act.notes}
                      </Text>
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
                  placeholder="Ask a question or share an update on your documents..."
                />
                <Button
                  variant="accent"
                  style={styles.touchBtn}
                  loading={followUpMutation.isPending}
                  accessibilityLabel="Send follow-up note to your advisor"
                  onPress={() => form.handleSubmit(handleFollowUp)()}
                >
                  Send Follow-Up
                </Button>
              </CardContent>
            </Card>
          </>
        )}
      </KeyboardAwareScreen>
    </RoleGuard>
  )
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaItem}>
      <Text maxFontSizeMultiplier={2} style={styles.metaLabel}>
        {label}
      </Text>
      <Text maxFontSizeMultiplier={2} style={styles.metaValue}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  touchBtn: { minHeight: MIN_TAP },
  summary: { paddingTop: 16, gap: 8 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  uniTitle: { fontSize: 17, fontWeight: '800', color: colors.foreground, lineHeight: 23 },
  programme: { fontSize: 14, fontWeight: '600', color: colors.foreground, lineHeight: 20 },
  sub: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metaItem: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 125,
    gap: 2,
  },
  metaLabel: { fontSize: 11.5, fontWeight: '600', color: colors.mutedForeground },
  metaValue: { fontSize: 13, fontWeight: '700', color: colors.foreground, lineHeight: 18 },
  stageStepText: { fontSize: 12.5, fontWeight: '600', color: colors.mutedForeground },
  milestoneList: { gap: 8 },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  milestoneRowCurrent: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  milestoneBody: { flex: 1, gap: 2 },
  milestoneLabel: { fontSize: 13.5, fontWeight: '600', color: colors.mutedForeground },
  milestoneDoneText: { color: colors.foreground },
  milestoneCurrentText: { fontWeight: '700', color: colors.secondaryForeground },
  milestoneActiveSub: { fontSize: 12, color: colors.secondaryForeground, lineHeight: 17 },
  timeline: { gap: 10 },
  emptyTimeline: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 4,
  },
  emptyTimelineTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground },
  actBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    gap: 6,
  },
  date: { fontSize: 11.5, color: colors.mutedForeground },
  authorLine: { fontSize: 12, fontWeight: '600', color: colors.mutedForeground },
  actNotes: { fontSize: 13.5, lineHeight: 19, color: colors.foreground },
  followForm: { gap: 12 },
})

