import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocalSearchParams } from 'expo-router'
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  UserCheck,
} from 'lucide-react-native'
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useAddApplicationActivity,
  useApplicationDetail,
  useUpdateApplicationStatus,
} from '@/api/applicationsApi'
import type { ApplicationProcessingStatus } from '@/api/types'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate, formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const noteSchema = z.object({
  notes: z.string().min(3, 'Enter an admission update note'),
})

type NoteValues = z.infer<typeof noteSchema>

const WORKFLOW_STAGES: { label: string; value: ApplicationProcessingStatus }[] = [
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
]

const OUTCOME_STAGES: { label: string; value: ApplicationProcessingStatus }[] = [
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
      <RoleGuard allowedRoles={['APPLICATION_ADMIN', 'SUPER_ADMIN']}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <LoadingState label="Loading application record..." />
        </SafeAreaView>
      </RoleGuard>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <RoleGuard allowedRoles={['APPLICATION_ADMIN', 'SUPER_ADMIN']}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.padded}>
            <ScreenHeader title="Application" showBack />
            <EmptyState
              title="Record Not Found"
              description="Application record unavailable. Check the link or try reloading."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  fullWidth
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading application detail"
                  onPress={() => detailQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          </View>
        </SafeAreaView>
      </RoleGuard>
    )
  }

  const { application, enquiry, transfer, activities } = detailQuery.data
  const workflowIdx = WORKFLOW_STAGES.findIndex((s) => s.value === application.processingStatus)
  const isOutcome = workflowIdx < 0
  const prevStage = workflowIdx > 0 ? WORKFLOW_STAGES[workflowIdx - 1] : null
  const nextStage =
    workflowIdx >= 0 && workflowIdx < WORKFLOW_STAGES.length - 1
      ? WORKFLOW_STAGES[workflowIdx + 1]
      : null

  const handleStageSelect = async (nextStatus: ApplicationProcessingStatus) => {
    if (!user || nextStatus === application.processingStatus) return
    try {
      await updateStatus.mutateAsync({
        processingStatus: nextStatus,
        adminId: user.id,
        adminName: user.name,
      })
      Alert.alert('Updated', `Stage set to ${nextStatus}`)
    } catch (err) {
      Alert.alert('Update Failed', err instanceof Error ? err.message : 'Unable to update stage')
    }
  }

  const handlePostNote = async (values: NoteValues) => {
    if (!user) return
    try {
      await addActivity.mutateAsync({
        type: 'NOTE',
        notes: values.notes.trim(),
        isInternal: false,
        adminId: user.id,
        adminName: user.name,
      })
      form.reset({ notes: '' })
    } catch (err) {
      Alert.alert('Post Failed', err instanceof Error ? err.message : 'Unable to post update')
    }
  }

  return (
    <RoleGuard allowedRoles={['APPLICATION_ADMIN', 'SUPER_ADMIN']}>
      <KeyboardAwareScreen>
        <ScreenHeader
          title={enquiry.fullName}
          description={`${enquiry.referenceNumber} · Updated ${formatDateTime(application.updatedAt)}`}
          showBack
        />

        <Card>
          <CardHeader>
            <CardTitle>Application Record</CardTitle>
          </CardHeader>
          <CardContent style={styles.body}>
            <View style={styles.topBadges}>
              <Badge variant="outline">{enquiry.referenceNumber}</Badge>
              <StatusBadge status={application.processingStatus} />
            </View>

            <View style={styles.infoList}>
              <View style={styles.infoRow}>
                <GraduationCap size={15} color={colors.mutedForeground} />
                <Text maxFontSizeMultiplier={2} style={styles.meta}>
                  {enquiry.universityName ?? enquiry.destinationCountry} · {enquiry.programmeInterest} ({enquiry.studyLevel})
                </Text>
              </View>
              <View style={styles.infoRow}>
                <UserCheck size={15} color={colors.mutedForeground} />
                <Text maxFontSizeMultiplier={2} style={styles.sub}>
                  Owner: {application.ownerAdminName}
                  {transfer ? ` · Handover from ${transfer.fromRepName}` : ''}
                </Text>
              </View>
            </View>

            {application.internalNotes ? (
              <View style={styles.notesBox}>
                <Text maxFontSizeMultiplier={2} style={styles.notesLabel}>
                  Handover & Internal Notes
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.notesText}>
                  {application.internalNotes}
                </Text>
              </View>
            ) : null}

            {application.importantDates.length > 0 ? (
              <View style={styles.datesWrap}>
                <Text maxFontSizeMultiplier={2} style={styles.notesLabel}>
                  Key Deadlines
                </Text>
                {application.importantDates.map((d, idx) => (
                  <View key={`${d.label}-${idx}`} style={styles.dateRow}>
                    <Calendar size={13} color={colors.accent} />
                    <Text maxFontSizeMultiplier={2} style={styles.dateLabel}>
                      {d.label}
                    </Text>
                    <Text maxFontSizeMultiplier={2} style={styles.dateValue}>
                      {formatDate(d.date)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <View style={styles.trackerHeader}>
              <CardTitle>13-Stage Processing Tracker</CardTitle>
              <Badge variant={isOutcome ? 'outline' : 'secondary'}>
                {isOutcome
                  ? `Outcome · ${application.processingStatus}`
                  : `Stage ${workflowIdx + 1} of ${WORKFLOW_STAGES.length}`}
              </Badge>
            </View>
            <CardDescription>
              Use the steppers or select any stage below to update student-facing admissions progress.
            </CardDescription>
          </CardHeader>
          <CardContent style={styles.trackerBody}>
            <View style={styles.segmentTrack} accessibilityLabel="Stage progress indicator">
              {WORKFLOW_STAGES.map((stage, idx) => {
                const completed = !isOutcome && idx < workflowIdx
                const current = !isOutcome && idx === workflowIdx
                return (
                  <View
                    key={stage.value}
                    style={[
                      styles.segmentBar,
                      completed && styles.segmentCompleted,
                      current && styles.segmentCurrent,
                      isOutcome && styles.segmentOutcome,
                    ]}
                  />
                )
              })}
            </View>

            <View style={styles.stepperRow}>
              <Button
                size="sm"
                variant="outline"
                style={[styles.stepperBtn, styles.touchBtn]}
                icon={<ChevronLeft size={15} color={colors.foreground} />}
                disabled={!prevStage || updateStatus.isPending}
                accessibilityLabel={
                  prevStage ? `Previous stage: ${prevStage.label}` : 'No previous stage'
                }
                onPress={() => prevStage && handleStageSelect(prevStage.value)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="accent"
                style={[styles.stepperBtn, styles.touchBtn]}
                icon={<ChevronRight size={15} color={colors.accentForeground} />}
                loading={updateStatus.isPending}
                disabled={!nextStage || updateStatus.isPending}
                accessibilityLabel={
                  nextStage ? `Advance to ${nextStage.label}` : 'No next stage'
                }
                onPress={() => nextStage && handleStageSelect(nextStage.value)}
              >
                {nextStage ? 'Next Stage' : 'Final Stage'}
              </Button>
            </View>

            <View style={styles.stageList}>
              {WORKFLOW_STAGES.map((stage, idx) => {
                const isCurrent = application.processingStatus === stage.value
                const isCompleted = !isOutcome && idx < workflowIdx
                return (
                  <Pressable
                    key={stage.value}
                    accessibilityRole="button"
                    accessibilityLabel={`Stage ${idx + 1} of 13: ${stage.label}`}
                    accessibilityState={{ selected: isCurrent, disabled: updateStatus.isPending }}
                    disabled={updateStatus.isPending}
                    onPress={() => handleStageSelect(stage.value)}
                    style={({ pressed }) => [
                      styles.stageRow,
                      isCurrent && styles.stageRowCurrent,
                      isCompleted && styles.stageRowCompleted,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.stepCircle,
                        isCompleted && styles.stepCircleDone,
                        isCurrent && styles.stepCircleCurrent,
                      ]}
                    >
                      {isCompleted ? (
                        <CheckCircle2 size={14} color={colors.success} />
                      ) : (
                        <Text
                          maxFontSizeMultiplier={2}
                          style={[
                            styles.stepNumber,
                            isCurrent && styles.stepNumberCurrent,
                          ]}
                        >
                          {idx + 1}
                        </Text>
                      )}
                    </View>
                    <Text
                      maxFontSizeMultiplier={2}
                      style={[
                        styles.stageRowText,
                        isCurrent && styles.stageRowTextCurrent,
                      ]}
                    >
                      {stage.label}
                    </Text>
                    {isCurrent ? <Badge variant="secondary">Current</Badge> : null}
                  </Pressable>
                )
              })}
            </View>

            <View style={styles.outcomeDivider}>
              <Text maxFontSizeMultiplier={2} style={styles.outcomeHeading}>
                Outcome / Closeout Stages
              </Text>
            </View>

            <View style={styles.stageList}>
              {OUTCOME_STAGES.map((stage, idx) => {
                const isCurrent = application.processingStatus === stage.value
                const stageNum = WORKFLOW_STAGES.length + idx + 1
                return (
                  <Pressable
                    key={stage.value}
                    accessibilityRole="button"
                    accessibilityLabel={`Stage ${stageNum} of 13: ${stage.label}`}
                    accessibilityState={{ selected: isCurrent, disabled: updateStatus.isPending }}
                    disabled={updateStatus.isPending}
                    onPress={() => handleStageSelect(stage.value)}
                    style={({ pressed }) => [
                      styles.stageRow,
                      isCurrent && styles.stageRowOutcomeCurrent,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.stepCircle,
                        isCurrent && styles.stepCircleOutcome,
                      ]}
                    >
                      <Text
                        maxFontSizeMultiplier={2}
                        style={[
                          styles.stepNumber,
                          isCurrent && styles.stepNumberOutcome,
                        ]}
                      >
                        {stageNum}
                      </Text>
                    </View>
                    <Text
                      maxFontSizeMultiplier={2}
                      style={[
                        styles.stageRowText,
                        isCurrent && styles.stageRowTextOutcome,
                      ]}
                    >
                      {stage.label}
                    </Text>
                    {isCurrent ? <Badge variant="destructive">Active</Badge> : null}
                  </Pressable>
                )
              })}
            </View>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Log Admission Update</CardTitle>
            <CardDescription>
              Updates posted here are visible to the student in their portal timeline.
            </CardDescription>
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
              size="sm"
              variant="accent"
              fullWidth
              style={styles.touchBtn}
              loading={addActivity.isPending}
              accessibilityLabel="Post Student-Visible Update"
              onPress={() => form.handleSubmit(handlePostNote)()}
            >
              Post Student-Visible Update
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activity Timeline ({activities.length})</CardTitle>
          </CardHeader>
          <CardContent style={styles.list}>
            {activities.length === 0 ? (
              <View style={styles.emptyTimeline}>
                <Text maxFontSizeMultiplier={2} style={styles.emptyTimelineText}>
                  No admission timeline notes logged yet.
                </Text>
              </View>
            ) : (
              activities.map((a) => (
                <View key={a.id} style={styles.actBox}>
                  <View style={styles.topRow}>
                    <View style={styles.badgeGroup}>
                      <Badge variant="outline">{a.type.replace(/_/g, ' ')}</Badge>
                      <Badge variant={a.isInternal ? 'default' : 'secondary'}>
                        {a.isInternal ? 'Internal' : 'Visible'}
                      </Badge>
                    </View>
                    <Text maxFontSizeMultiplier={2} style={styles.date}>
                      {formatDateTime(a.createdAt)}
                    </Text>
                  </View>
                  <Text maxFontSizeMultiplier={2} style={styles.actText}>
                    {a.notes}
                  </Text>
                  {a.adminName ? (
                    <Text maxFontSizeMultiplier={2} style={styles.authorText}>
                      By {a.adminName}
                    </Text>
                  ) : null}
                </View>
              ))
            )}
          </CardContent>
        </Card>
      </KeyboardAwareScreen>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, padding: 20 },
  body: { gap: 12 },
  topBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  infoList: { gap: 8 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  meta: { flex: 1, fontSize: 14, fontWeight: '700', lineHeight: 20, color: colors.foreground },
  sub: { flex: 1, fontSize: 13, lineHeight: 18.5, color: colors.mutedForeground },
  notesBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    padding: 12,
    gap: 4,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mutedForeground,
  },
  notesText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.foreground,
  },
  datesWrap: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    padding: 12,
    gap: 8,
  },
  dateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  dateLabel: {
    flex: 1,
    minWidth: 140,
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  dateValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  trackerHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  trackerBody: {
    gap: 12,
  },
  segmentTrack: {
    flexDirection: 'row',
    gap: 3,
  },
  segmentBar: {
    flex: 1,
    height: 6,
    borderRadius: radii.full,
    backgroundColor: colors.muted,
  },
  segmentCompleted: {
    backgroundColor: colors.success,
  },
  segmentCurrent: {
    backgroundColor: colors.accent,
  },
  segmentOutcome: {
    backgroundColor: colors.input,
  },
  stepperRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  stepperBtn: {
    flex: 1,
    minWidth: 130,
  },
  stageList: {
    gap: 6,
  },
  stageRow: {
    minHeight: MIN_TAP,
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
  stageRowCurrent: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  stageRowCompleted: {
    backgroundColor: colors.successBg,
    borderColor: colors.successBorder,
  },
  stageRowOutcomeCurrent: {
    backgroundColor: colors.card,
    borderColor: colors.destructive,
  },
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: radii.full,
    backgroundColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleDone: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.successBorder,
  },
  stepCircleCurrent: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  stepCircleOutcome: {
    backgroundColor: colors.destructive,
  },
  stepNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mutedForeground,
    fontVariant: ['tabular-nums'],
  },
  stepNumberCurrent: {
    color: colors.secondaryForeground,
  },
  stepNumberOutcome: {
    color: colors.destructiveForeground,
  },
  stageRowText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
    color: colors.foreground,
  },
  stageRowTextCurrent: {
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  stageRowTextOutcome: {
    fontWeight: '700',
    color: colors.destructive,
  },
  outcomeDivider: {
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  outcomeHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mutedForeground,
  },
  form: { gap: 12 },
  list: { gap: 10 },
  emptyTimeline: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    padding: 14,
  },
  emptyTimelineText: {
    fontSize: 13,
    color: colors.mutedForeground,
  },
  actBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    padding: 12,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgeGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  date: { fontSize: 11.5, color: colors.mutedForeground },
  actText: { fontSize: 13.5, lineHeight: 19, color: colors.foreground },
  authorText: { fontSize: 11.5, fontWeight: '600', color: colors.mutedForeground },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})
