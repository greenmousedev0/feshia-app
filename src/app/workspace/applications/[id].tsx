import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocalSearchParams } from 'expo-router'
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Lock,
  Paperclip,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react-native'
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useAddApplicationActivity,
  useApplicationDetail,
  useUpdateApplicationStatus,
} from '@/api/applicationsApi'
import { extract_message } from '@/api/client'
import type {
  ActivityAttachment,
  ActivityType,
  ApplicationProcessingStatus,
} from '@/api/types'
import {
  toActivityAttachment,
  uploadMediaFilesSettled,
  type UploadFileInput,
  type UploadFileProgressState,
} from '@/api/uploadsApi'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card'
import { Input, TextArea } from '@/components/ui/Input'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate, formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const activitySchema = z.object({
  type: z.enum(['NOTE', 'CALL', 'EMAIL', 'MEETING']),
  notes: z.string().trim().min(3, 'Enter an admission update note'),
})

type ActivityValues = z.infer<typeof activitySchema>

const ACTIVITY_TYPES: { label: string; value: ActivityValues['type'] }[] = [
  { label: 'Note', value: 'NOTE' },
  { label: 'Call', value: 'CALL' },
  { label: 'Email', value: 'EMAIL' },
  { label: 'Meeting', value: 'MEETING' },
]

interface PendingAttachmentItem {
  id: string
  name: string
  file: UploadFileInput
  status: 'pending' | 'uploading' | 'success' | 'error'
  progress: number
  uploaded?: ActivityAttachment
  error?: string
}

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

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function pickAttachmentFiles(): Promise<
  { name: string; file: UploadFileInput }[]
> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return new Promise((resolve) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.multiple = true
      input.accept = 'image/*,.pdf,.doc,.docx,.txt'
      input.onchange = () => {
        const list = input.files ? Array.from(input.files) : []
        resolve(list.map((f) => ({ name: f.name, file: f })))
      }
      input.click()
    })
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const docPicker = require('expo-document-picker') as {
      getDocumentAsync?: (opts?: {
        multiple?: boolean
        copyToCacheDirectory?: boolean
      }) => Promise<{
        canceled: boolean
        assets?: { uri: string; name: string; mimeType?: string; size?: number }[]
      }>
    }
    if (docPicker?.getDocumentAsync) {
      const result = await docPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
      })
      if (result.canceled || !result.assets) return []
      return result.assets.map((asset) => ({
        name: asset.name,
        file: {
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType ?? 'application/octet-stream',
          size: asset.size,
        },
      }))
    }
  } catch {
    // Fall through to alert when native picker is unavailable
  }

  Alert.alert(
    'Attachments Unavailable',
    'Document picking is not available in this build. You can still log a note without attachments.',
  )
  return []
}

export default function ApplicationDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const { user } = useAuth()
  const detailQuery = useApplicationDetail(id)
  const updateStatus = useUpdateApplicationStatus(id)
  const addActivity = useAddApplicationActivity(
    id,
    detailQuery.data?.enquiry.id ?? '',
  )

  const [internalNotesDraft, setInternalNotesDraft] = useState('')
  const [studentVisibleNoteDraft, setStudentVisibleNoteDraft] = useState('')
  const [deadlinesDraft, setDeadlinesDraft] = useState<
    { label: string; date: string }[]
  >([])
  const [newDeadlineLabel, setNewDeadlineLabel] = useState('')
  const [newDeadlineDate, setNewDeadlineDate] = useState('')

  const [isInternalActivity, setIsInternalActivity] = useState(false)
  const [pendingAttachments, setPendingAttachments] = useState<
    PendingAttachmentItem[]
  >([])
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false)

  const form = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: { type: 'NOTE', notes: '' },
  })

  const selectedActivityType = form.watch('type')

  useEffect(() => {
    const app = detailQuery.data?.application
    if (!app) return
    setInternalNotesDraft(app.internalNotes ?? '')
    setDeadlinesDraft(app.importantDates ?? [])
  }, [detailQuery.data?.application])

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
              description={extract_message(
                detailQuery.error,
                'Application record unavailable. Check the link or try reloading.',
              )}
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
  const workflowIdx = WORKFLOW_STAGES.findIndex(
    (s) => s.value === application.processingStatus,
  )
  const isOutcome = workflowIdx < 0
  const prevStage = workflowIdx > 0 ? WORKFLOW_STAGES[workflowIdx - 1] : null
  const nextStage =
    workflowIdx >= 0 && workflowIdx < WORKFLOW_STAGES.length - 1
      ? WORKFLOW_STAGES[workflowIdx + 1]
      : null

  const handleStageSelect = async (nextStatus: ApplicationProcessingStatus) => {
    if (nextStatus === application.processingStatus) return
    try {
      await updateStatus.mutateAsync({
        processingStatus: nextStatus,
        adminId: user?.id,
        adminName: user?.name,
      })
      Alert.alert('Updated', `Stage set to ${nextStatus}`)
    } catch (err) {
      Alert.alert(
        'Update Failed',
        extract_message(err, 'Unable to update stage'),
      )
    }
  }

  const handleAddDeadline = () => {
    const label = newDeadlineLabel.trim()
    const date = newDeadlineDate.trim()
    if (!label || !date) {
      Alert.alert(
        'Missing Deadline Details',
        'Enter both a deadline label and a date (e.g. 2026-09-15).',
      )
      return
    }
    setDeadlinesDraft((prev) => [
      ...prev.filter((d) => d.label.toLowerCase() !== label.toLowerCase()),
      { label, date },
    ])
    setNewDeadlineLabel('')
    setNewDeadlineDate('')
  }

  const handleRemoveDeadline = (index: number) => {
    setDeadlinesDraft((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleSaveNotesAndDates = async () => {
    try {
      await updateStatus.mutateAsync({
        processingStatus: application.processingStatus,
        internalNotes: internalNotesDraft,
        studentVisibleNote: studentVisibleNoteDraft,
        importantDates: deadlinesDraft,
        adminId: user?.id,
        adminName: user?.name,
      })
      setStudentVisibleNoteDraft('')
      Alert.alert('Saved', 'Application notes and deadlines updated.')
    } catch (err) {
      Alert.alert(
        'Save Failed',
        extract_message(err, 'Unable to save notes and deadlines'),
      )
    }
  }

  const handleAttachFiles = async () => {
    const picked = await pickAttachmentFiles()
    if (picked.length === 0) return

    setPendingAttachments((prev) => [
      ...prev,
      ...picked.map((item, idx) => ({
        id: `att-${Date.now()}-${idx}`,
        name: item.name,
        file: item.file,
        status: 'pending' as const,
        progress: 0,
      })),
    ])
  }

  const handleRemovePendingAttachment = (attId: string) => {
    setPendingAttachments((prev) => prev.filter((item) => item.id !== attId))
  }

  const handlePostActivity = async (values: ActivityValues) => {
    if (isUploadingAttachments || addActivity.isPending) return

    const uploadedAttachments: ActivityAttachment[] = []
    const itemsToUpload = pendingAttachments.filter((item) => !item.uploaded)

    for (const item of pendingAttachments) {
      if (item.uploaded) {
        uploadedAttachments.push(item.uploaded)
      }
    }

    if (itemsToUpload.length > 0) {
      setIsUploadingAttachments(true)
      try {
        const settled = await uploadMediaFilesSettled(
          itemsToUpload.map((item) => item.file),
          {
            folder: 'documents',
            resourceType: 'auto',
            onStateChange: (states: UploadFileProgressState[]) => {
              setPendingAttachments((prev) =>
                prev.map((item) => {
                  const uploadIdx = itemsToUpload.findIndex(
                    (u) => u.id === item.id,
                  )
                  if (uploadIdx < 0) return item
                  const st = states[uploadIdx]
                  if (!st) return item
                  return {
                    ...item,
                    status: st.status,
                    progress: st.progress,
                    error: st.error,
                    uploaded: st.result
                      ? toActivityAttachment(st.result, item.file)
                      : item.uploaded,
                  }
                }),
              )
            },
          },
        )

        let firstFailureMessage: string | null = null
        settled.forEach((result, idx) => {
          const item = itemsToUpload[idx]
          if (result.status === 'fulfilled') {
            uploadedAttachments.push(
              toActivityAttachment(result.value, item.file),
            )
          } else if (!firstFailureMessage) {
            firstFailureMessage = extract_message(
              result.reason,
              `Failed to upload ${item.name}`,
            )
          }
        })

        if (firstFailureMessage) {
          Alert.alert('Upload Failed', firstFailureMessage)
          return
        }
      } finally {
        setIsUploadingAttachments(false)
      }
    }

    try {
      await addActivity.mutateAsync({
        type: values.type as ActivityType,
        notes: values.notes.trim(),
        isInternal: isInternalActivity,
        attachments:
          uploadedAttachments.length > 0 ? uploadedAttachments : undefined,
        adminId: user?.id,
        adminName: user?.name,
      })
      form.reset({ type: values.type, notes: '' })
      setPendingAttachments([])
    } catch (err) {
      Alert.alert(
        'Post Failed',
        extract_message(err, 'Unable to log activity'),
      )
    }
  }

  const handleOpenAttachment = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url)
      if (!supported) {
        Alert.alert('Cannot Open File', 'Unable to open this attachment URL.')
        return
      }
      await Linking.openURL(url)
    } catch (err) {
      Alert.alert(
        'Cannot Open File',
        extract_message(err, 'Unable to open this attachment.'),
      )
    }
  }

  return (
    <RoleGuard allowedRoles={['APPLICATION_ADMIN', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <KeyboardAwareScrollView
          bottomOffset={24}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={detailQuery.isRefetching}
              onRefresh={() => {
                void detailQuery.refetch()
              }}
              tintColor={colors.accent}
            />
          }
        >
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
                    {enquiry.universityName ?? enquiry.destinationCountry} ·{' '}
                    {enquiry.programmeInterest} ({enquiry.studyLevel})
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
                <View style={styles.internalNotesBanner}>
                  <View style={styles.internalHeaderRow}>
                    <Lock size={13} color={colors.warning} />
                    <Text maxFontSizeMultiplier={2} style={styles.internalBannerLabel}>
                      Internal Notes (Staff Only)
                    </Text>
                  </View>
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
              <View
                style={styles.segmentTrack}
                accessibilityLabel="Stage progress indicator"
              >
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
                    prevStage
                      ? `Previous stage: ${prevStage.label}`
                      : 'No previous stage'
                  }
                  onPress={() => prevStage && handleStageSelect(prevStage.value)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="accent"
                  style={[styles.stepperBtn, styles.touchBtn]}
                  icon={
                    <ChevronRight size={15} color={colors.accentForeground} />
                  }
                  loading={updateStatus.isPending}
                  disabled={!nextStage || updateStatus.isPending}
                  accessibilityLabel={
                    nextStage
                      ? `Advance to ${nextStage.label}`
                      : 'No next stage'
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
                      accessibilityState={{
                        selected: isCurrent,
                        disabled: updateStatus.isPending,
                      }}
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
                      {isCurrent ? (
                        <Badge variant="secondary">Current</Badge>
                      ) : null}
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
                      accessibilityState={{
                        selected: isCurrent,
                        disabled: updateStatus.isPending,
                      }}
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
                      {isCurrent ? (
                        <Badge variant="destructive">Active</Badge>
                      ) : null}
                    </Pressable>
                  )
                })}
              </View>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notes & Key Deadlines</CardTitle>
              <CardDescription>
                Separate staff-only internal notes from student-visible progress notes and deadlines.
              </CardDescription>
            </CardHeader>
            <CardContent style={styles.form}>
              <View style={styles.fieldGroup}>
                <View style={styles.fieldHeaderRow}>
                  <Text maxFontSizeMultiplier={2} style={styles.fieldLabel}>
                    Internal Notes
                  </Text>
                  <Badge variant="warning">Staff Only</Badge>
                </View>
                <TextArea
                  value={internalNotesDraft}
                  onChangeText={setInternalNotesDraft}
                  placeholder="Handover context, compliance checks, or internal officer notes..."
                  accessibilityLabel="Internal staff-only notes"
                  maxFontSizeMultiplier={2}
                />
              </View>

              <View style={styles.fieldGroup}>
                <View style={styles.fieldHeaderRow}>
                  <Text maxFontSizeMultiplier={2} style={styles.fieldLabel}>
                    Student-Visible Progress Note
                  </Text>
                  <Badge variant="secondary">Visible to Student</Badge>
                </View>
                <TextArea
                  value={studentVisibleNoteDraft}
                  onChangeText={setStudentVisibleNoteDraft}
                  placeholder="Optional summary note shown on the student's application progress..."
                  accessibilityLabel="Student-visible progress note"
                  maxFontSizeMultiplier={2}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text maxFontSizeMultiplier={2} style={styles.fieldLabel}>
                  Key Deadlines
                </Text>
                {deadlinesDraft.length > 0 ? (
                  <View style={styles.deadlineDraftList}>
                    {deadlinesDraft.map((d, idx) => (
                      <View
                        key={`${d.label}-${idx}`}
                        style={styles.deadlineDraftRow}
                      >
                        <View style={styles.deadlineDraftInfo}>
                          <Text
                            maxFontSizeMultiplier={2}
                            style={styles.dateLabel}
                          >
                            {d.label}
                          </Text>
                          <Text
                            maxFontSizeMultiplier={2}
                            style={styles.dateValue}
                          >
                            {d.date}
                          </Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Remove deadline ${d.label}`}
                          onPress={() => handleRemoveDeadline(idx)}
                          style={({ pressed }) => [
                            styles.iconTapBtn,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Trash2 size={16} color={colors.destructive} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                ) : null}

                <View style={styles.deadlineAddRow}>
                  <Input
                    value={newDeadlineLabel}
                    onChangeText={setNewDeadlineLabel}
                    placeholder="Label (e.g. CAS Deadline)"
                    accessibilityLabel="New deadline label"
                    maxFontSizeMultiplier={2}
                    style={styles.deadlineInput}
                  />
                  <Input
                    value={newDeadlineDate}
                    onChangeText={setNewDeadlineDate}
                    placeholder="YYYY-MM-DD"
                    accessibilityLabel="New deadline date"
                    maxFontSizeMultiplier={2}
                    style={styles.deadlineDateInput}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add key deadline"
                    onPress={handleAddDeadline}
                    style={({ pressed }) => [
                      styles.addDeadlineBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Plus size={18} color={colors.foreground} />
                  </Pressable>
                </View>
              </View>

              <Button
                size="sm"
                variant="primary"
                fullWidth
                style={styles.touchBtn}
                loading={updateStatus.isPending}
                disabled={updateStatus.isPending}
                accessibilityLabel="Save Notes and Deadlines"
                onPress={handleSaveNotesAndDates}
              >
                Save Notes & Deadlines
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Log Admission Activity</CardTitle>
              <CardDescription>
                Record a call, email, meeting, or note with optional file attachments.
              </CardDescription>
            </CardHeader>
            <CardContent style={styles.form}>
              <View style={styles.fieldGroup}>
                <Text maxFontSizeMultiplier={2} style={styles.fieldLabel}>
                  Activity Type
                </Text>
                <View style={styles.chipRow}>
                  {ACTIVITY_TYPES.map((opt) => {
                    const active = selectedActivityType === opt.value
                    return (
                      <Pressable
                        key={opt.value}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${opt.label} activity type`}
                        accessibilityState={{ selected: active }}
                        onPress={() =>
                          form.setValue('type', opt.value, {
                            shouldValidate: true,
                          })
                        }
                        style={({ pressed }) => [
                          styles.optionChip,
                          active && styles.optionChipActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text
                          maxFontSizeMultiplier={2}
                          style={[
                            styles.optionChipText,
                            active && styles.optionChipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text maxFontSizeMultiplier={2} style={styles.fieldLabel}>
                  Visibility
                </Text>
                <View style={styles.chipRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Set activity visible to student"
                    accessibilityState={{ selected: !isInternalActivity }}
                    onPress={() => setIsInternalActivity(false)}
                    style={({ pressed }) => [
                      styles.visibilityChip,
                      !isInternalActivity && styles.optionChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Eye
                      size={15}
                      color={
                        !isInternalActivity
                          ? colors.secondaryForeground
                          : colors.mutedForeground
                      }
                    />
                    <Text
                      maxFontSizeMultiplier={2}
                      style={[
                        styles.optionChipText,
                        !isInternalActivity && styles.optionChipTextActive,
                      ]}
                    >
                      Student-Visible
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Set activity internal staff only"
                    accessibilityState={{ selected: isInternalActivity }}
                    onPress={() => setIsInternalActivity(true)}
                    style={({ pressed }) => [
                      styles.visibilityChip,
                      isInternalActivity && styles.internalChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <EyeOff
                      size={15}
                      color={
                        isInternalActivity
                          ? colors.warning
                          : colors.mutedForeground
                      }
                    />
                    <Text
                      maxFontSizeMultiplier={2}
                      style={[
                        styles.optionChipText,
                        isInternalActivity && styles.internalChipTextActive,
                      ]}
                    >
                      Internal Only (Staff)
                    </Text>
                  </Pressable>
                </View>
                <Text maxFontSizeMultiplier={2} style={styles.helperText}>
                  {isInternalActivity
                    ? 'Staff-only entry. Never shown on student-facing screens.'
                    : 'Visible to the student in their application timeline.'}
                </Text>
              </View>

              <FormTextArea
                control={form.control}
                name="notes"
                label={
                  isInternalActivity ? 'Internal Activity Note' : 'Student-Visible Note'
                }
                required
                placeholder="Record document checklist, CAS status, call summary, or visa note..."
              />

              {pendingAttachments.length > 0 ? (
                <View style={styles.pendingAttachmentsWrap}>
                  {pendingAttachments.map((att) => (
                    <View key={att.id} style={styles.pendingAttachmentRow}>
                      <FileText size={15} color={colors.accent} />
                      <View style={styles.pendingAttachmentMeta}>
                        <Text
                          maxFontSizeMultiplier={2}
                          numberOfLines={1}
                          style={styles.pendingAttachmentName}
                        >
                          {att.name}
                        </Text>
                        <Text
                          maxFontSizeMultiplier={2}
                          style={styles.pendingAttachmentStatus}
                        >
                          {att.status === 'uploading'
                            ? `Uploading ${att.progress}%`
                            : att.status === 'success'
                              ? 'Uploaded'
                              : att.status === 'error'
                                ? att.error || 'Upload failed'
                                : 'Ready to upload'}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove attachment ${att.name}`}
                        onPress={() => handleRemovePendingAttachment(att.id)}
                        style={({ pressed }) => [
                          styles.iconTapBtn,
                          pressed && styles.pressed,
                        ]}
                      >
                        <X size={16} color={colors.mutedForeground} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.activityActionsRow}>
                <Button
                  size="sm"
                  variant="outline"
                  style={styles.attachBtn}
                  icon={<Paperclip size={15} color={colors.foreground} />}
                  disabled={isUploadingAttachments || addActivity.isPending}
                  accessibilityLabel="Attach files to admission activity"
                  onPress={handleAttachFiles}
                >
                  Attach Files
                </Button>
                <Button
                  size="sm"
                  variant="accent"
                  style={styles.submitActivityBtn}
                  loading={isUploadingAttachments || addActivity.isPending}
                  disabled={isUploadingAttachments || addActivity.isPending}
                  accessibilityLabel={
                    isInternalActivity
                      ? 'Log Internal Activity'
                      : 'Post Student-Visible Update'
                  }
                  onPress={() => form.handleSubmit(handlePostActivity)()}
                >
                  {isInternalActivity ? 'Log Internal' : 'Post Update'}
                </Button>
              </View>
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
                  <View
                    key={a.id}
                    style={[
                      styles.actBox,
                      a.isInternal && styles.actBoxInternal,
                    ]}
                  >
                    <View style={styles.topRow}>
                      <View style={styles.badgeGroup}>
                        <Badge variant="outline">
                          {a.type.replace(/_/g, ' ')}
                        </Badge>
                        <Badge variant={a.isInternal ? 'warning' : 'secondary'}>
                          {a.isInternal
                            ? 'Internal (Staff Only)'
                            : 'Student-Visible'}
                        </Badge>
                      </View>
                      <Text maxFontSizeMultiplier={2} style={styles.date}>
                        {formatDateTime(a.createdAt)}
                      </Text>
                    </View>
                    <Text maxFontSizeMultiplier={2} style={styles.actText}>
                      {a.notes}
                    </Text>

                    {a.attachments && a.attachments.length > 0 ? (
                      <View style={styles.attachmentsList}>
                        {a.attachments.map((att, idx) => {
                          const sizeLabel = formatFileSize(att.size)
                          return (
                            <Pressable
                              key={`${att.url}-${idx}`}
                              accessibilityRole="link"
                              accessibilityLabel={`Open attachment ${att.name}`}
                              onPress={() => handleOpenAttachment(att.url)}
                              style={({ pressed }) => [
                                styles.attachmentLinkRow,
                                pressed && styles.pressed,
                              ]}
                            >
                              <FileText size={14} color={colors.accent} />
                              <Text
                                maxFontSizeMultiplier={2}
                                numberOfLines={1}
                                style={styles.attachmentLinkText}
                              >
                                {att.name}
                                {sizeLabel ? ` (${sizeLabel})` : ''}
                              </Text>
                            </Pressable>
                          )
                        })}
                      </View>
                    ) : null}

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
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 20, paddingBottom: 40, gap: 18 },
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
  meta: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
    color: colors.foreground,
  },
  sub: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18.5,
    color: colors.mutedForeground,
  },
  internalNotesBanner: {
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radii.lg,
    backgroundColor: colors.warningBg,
    padding: 12,
    gap: 6,
  },
  internalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  internalBannerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.warning,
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
  form: { gap: 14 },
  fieldGroup: { gap: 8 },
  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedForeground,
  },
  deadlineDraftList: {
    gap: 6,
  },
  deadlineDraftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.background,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 6,
  },
  deadlineDraftInfo: {
    flex: 1,
    gap: 2,
  },
  deadlineAddRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  deadlineInput: {
    flex: 1,
    minWidth: 140,
    minHeight: MIN_TAP,
  },
  deadlineDateInput: {
    width: 118,
    minHeight: MIN_TAP,
  },
  addDeadlineBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTapBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionChip: {
    flex: 1,
    minWidth: 74,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.card,
  },
  optionChipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  optionChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  optionChipTextActive: {
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  visibilityChip: {
    flex: 1,
    minWidth: 140,
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.card,
  },
  internalChipActive: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
  },
  internalChipTextActive: {
    fontWeight: '700',
    color: colors.warning,
  },
  pendingAttachmentsWrap: {
    gap: 8,
  },
  pendingAttachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.background,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 6,
  },
  pendingAttachmentMeta: {
    flex: 1,
    gap: 2,
  },
  pendingAttachmentName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  pendingAttachmentStatus: {
    fontSize: 11.5,
    color: colors.mutedForeground,
  },
  activityActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  attachBtn: {
    minHeight: MIN_TAP,
    minWidth: 124,
  },
  submitActivityBtn: {
    flex: 1,
    minHeight: MIN_TAP,
    minWidth: 140,
  },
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
    gap: 8,
  },
  actBoxInternal: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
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
  attachmentsList: {
    gap: 6,
    paddingTop: 2,
  },
  attachmentLinkRow: {
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  attachmentLinkText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryForeground,
  },
  authorText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})
