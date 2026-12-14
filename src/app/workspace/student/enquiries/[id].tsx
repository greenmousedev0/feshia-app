import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocalSearchParams } from 'expo-router'
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Paperclip,
  Send,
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
import { extract_message } from '@/api/client'
import {
  isPaymentPaid,
  usePostStudentFollowUp,
  useStudentEnquiryDetail,
} from '@/api/studentApi'
import type { ActivityAttachment, ActivityType } from '@/api/types'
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate, formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const followUpSchema = z.object({
  message: z.string().trim().min(1, 'Enter a follow-up message for your advisor'),
})

type FollowUpValues = z.infer<typeof followUpSchema>

interface PendingAttachmentItem {
  id: string
  name: string
  file: UploadFileInput
  status: 'pending' | 'uploading' | 'success' | 'error'
  progress: number
  uploaded?: ActivityAttachment
  error?: string
}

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
      return 'You'
    case 'CALL':
      return 'Advisor Call'
    case 'EMAIL':
      return 'Advisor Email'
    case 'MEETING':
      return 'Consultation'
    case 'STATUS_CHANGE':
      return 'Stage Update'
    case 'NOTE':
      return 'Advisor Update'
  }
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function pickAttachmentFiles(): Promise<{ name: string; file: UploadFileInput }[]> {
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
    // Optional native document picker if installed in the build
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
    // Fall through to alert below when native picker module is absent
  }

  Alert.alert(
    'Attachments Unavailable',
    'Document picking is not available in this build. You can still send a message to your advisor.',
  )
  return []
}

export default function StudentEnquiryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { user } = useAuth()
  const detailQuery = useStudentEnquiryDetail(user?.id ?? '', id ?? '')
  const followUpMutation = usePostStudentFollowUp(user?.id ?? '', id ?? '')
  const scrollRef = useRef<React.ComponentRef<typeof KeyboardAwareScrollView> | null>(
    null,
  )

  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachmentItem[]>([])
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false)

  const form = useForm<FollowUpValues>({
    resolver: zodResolver(followUpSchema),
    defaultValues: { message: '' },
  })

  const enquiry = detailQuery.data?.enquiry
  const applicationProgress = detailQuery.data?.applicationProgress ?? null
  const payment = detailQuery.data?.payment ?? null

  // Defense-in-depth: never render internal activities on student surfaces
  const activities = useMemo(
    () => (detailQuery.data?.activities ?? []).filter((act) => !act.isInternal),
    [detailQuery.data?.activities],
  )

  // De-duplicate initial enquiry message if already present in the activity thread
  const showInitialEnquiryBubble = useMemo(() => {
    const initialMsg = enquiry?.message?.trim()
    if (!initialMsg) return false
    return !activities.some((act) => act.notes.trim() === initialMsg)
  }, [enquiry?.message, activities])

  const threadCount = activities.length + (showInitialEnquiryBubble ? 1 : 0)

  useEffect(() => {
    if (threadCount > 0) {
      const timer = setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true })
      }, 120)
      return () => clearTimeout(timer)
    }
  }, [threadCount])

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

  const handleFollowUp = async (values: FollowUpValues) => {
    const trimmedMessage = values.message.trim()
    const currentPending = [...pendingAttachments]
    const needUpload = currentPending.filter((item) => !item.uploaded)
    const alreadyUploaded = currentPending
      .map((item) => item.uploaded)
      .filter((att): att is ActivityAttachment => Boolean(att))

    let finalAttachments: ActivityAttachment[] = [...alreadyUploaded]

    if (needUpload.length > 0) {
      setIsUploadingAttachments(true)
      try {
        const settled = await uploadMediaFilesSettled(
          needUpload.map((item) => item.file),
          {
            folder: 'documents',
            resourceType: 'auto',
            onStateChange: (states: UploadFileProgressState[]) => {
              setPendingAttachments((prev) =>
                prev.map((item) => {
                  const uploadIdx = needUpload.findIndex((u) => u.id === item.id)
                  if (uploadIdx === -1 || !states[uploadIdx]) return item
                  const st = states[uploadIdx]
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

        const failedErrors: string[] = []
        const newlyUploaded: ActivityAttachment[] = []

        settled.forEach((res, idx) => {
          const item = needUpload[idx]
          if (res.status === 'fulfilled') {
            newlyUploaded.push(toActivityAttachment(res.value, item.file))
          } else {
            failedErrors.push(
              extract_message(res.reason, `Failed to upload ${item.name}`),
            )
          }
        })

        if (failedErrors.length > 0) {
          Alert.alert(
            'Upload Failed',
            `${failedErrors[0]}. Your message draft was preserved.`,
          )
          return
        }

        finalAttachments = [...alreadyUploaded, ...newlyUploaded]
      } finally {
        setIsUploadingAttachments(false)
      }
    }

    try {
      await followUpMutation.mutateAsync({
        message: trimmedMessage,
        attachments: finalAttachments.length > 0 ? finalAttachments : undefined,
      })
      form.reset({ message: '' })
      setPendingAttachments([])
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true })
      }, 150)
    } catch (err) {
      // Preserve draft & attachments on failure
      Alert.alert(
        'Unable to Send',
        extract_message(err, 'Unable to send follow-up. Your draft was kept.'),
      )
    }
  }

  const milestone = enquiry ? resolveMilestoneIndex(enquiry.studentFacingStatus) : null
  const isSending = isUploadingAttachments || followUpMutation.isPending

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <KeyboardAwareScrollView
          ref={scrollRef}
          bottomOffset={24}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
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
            title="Enquiry Status"
            description="Follow your admissions progress and message your advisor."
            showBack
          />

          {detailQuery.isLoading ? (
            <LoadingState label="Loading enquiry updates..." />
          ) : detailQuery.isError || !enquiry ? (
            <EmptyState
              title="Enquiry Unavailable"
              description={extract_message(
                detailQuery.error,
                'This enquiry was not found or belongs to another account.',
              )}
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
                    <MetaItem label="Study Level" value={enquiry.studyLevel || 'Not specified'} />
                    <MetaItem label="Target Intake" value={enquiry.intake ?? 'Flexible'} />
                    <MetaItem
                      label="Assigned Advisor"
                      value={
                        applicationProgress?.ownerAdminName ??
                        enquiry.assignedRepName ??
                        'Pending assignment'
                      }
                    />
                    <MetaItem label="Submitted" value={formatDate(enquiry.createdAt)} />
                  </View>
                </CardContent>
              </Card>

              {applicationProgress ? (
                <Card>
                  <CardHeader>
                    <View style={styles.topRow}>
                      <CardTitle>Application Progress</CardTitle>
                      <StatusBadge status={applicationProgress.processingStatus} />
                    </View>
                  </CardHeader>
                  <CardContent style={styles.progressBody}>
                    {applicationProgress.ownerAdminName ? (
                      <Text maxFontSizeMultiplier={2} style={styles.authorLine}>
                        Application Officer: {applicationProgress.ownerAdminName}
                      </Text>
                    ) : null}
                    {applicationProgress.notes ? (
                      <View style={styles.visibleNoteBox}>
                        <Text maxFontSizeMultiplier={2} style={styles.visibleNoteLabel}>
                          Advisor Update
                        </Text>
                        <Text maxFontSizeMultiplier={2} style={styles.visibleNoteText}>
                          {applicationProgress.notes}
                        </Text>
                      </View>
                    ) : null}
                    {applicationProgress.importantDates.length > 0 ? (
                      <View style={styles.datesBox}>
                        <Text maxFontSizeMultiplier={2} style={styles.visibleNoteLabel}>
                          Important Dates
                        </Text>
                        {applicationProgress.importantDates.map((d, idx) => (
                          <View key={`${d.label}-${idx}`} style={styles.dateRow}>
                            <Calendar size={14} color={colors.accent} />
                            <Text maxFontSizeMultiplier={2} style={styles.dateLabel}>
                              {d.label}:
                            </Text>
                            <Text maxFontSizeMultiplier={2} style={styles.dateValue}>
                              {formatDate(d.date)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                    <Text maxFontSizeMultiplier={2} style={styles.date}>
                      Last updated {formatDateTime(applicationProgress.updatedAt)}
                    </Text>
                  </CardContent>
                </Card>
              ) : null}

              {payment ? (
                <Card>
                  <CardContent style={styles.paymentRow}>
                    <View style={styles.paymentInfo}>
                      <Text maxFontSizeMultiplier={2} style={styles.paymentTitle}>
                        Application Processing Fee
                      </Text>
                      <Text maxFontSizeMultiplier={2} style={styles.paymentMeta}>
                        {payment.currency} {payment.amount.toLocaleString()} · Ref:{' '}
                        {payment.reference || 'Pending'}
                      </Text>
                    </View>
                    <StatusBadge
                      status={isPaymentPaid(payment.status) ? 'Paid' : payment.status}
                    />
                  </CardContent>
                </Card>
              ) : null}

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
                    <CardTitle>Advisor Conversation</CardTitle>
                    <Text maxFontSizeMultiplier={2} style={styles.stageStepText}>
                      {threadCount} {threadCount === 1 ? 'message' : 'messages'}
                    </Text>
                  </View>
                </CardHeader>
                <CardContent style={styles.timeline}>
                  {threadCount === 0 ? (
                    <View style={styles.emptyTimeline}>
                      <Text maxFontSizeMultiplier={2} style={styles.emptyTimelineTitle}>
                        No messages yet
                      </Text>
                      <Text maxFontSizeMultiplier={2} style={styles.sub}>
                        Your advisor will post updates here, and you can send a follow-up below.
                      </Text>
                    </View>
                  ) : (
                    <>
                      {showInitialEnquiryBubble ? (
                        <View style={[styles.actBox, styles.studentBubble]}>
                          <View style={styles.topRow}>
                            <Badge variant="secondary">You · Initial Enquiry</Badge>
                            <Text maxFontSizeMultiplier={2} style={styles.date}>
                              {formatDateTime(enquiry.createdAt)}
                            </Text>
                          </View>
                          <Text maxFontSizeMultiplier={2} style={styles.actNotes}>
                            {enquiry.message}
                          </Text>
                        </View>
                      ) : null}

                      {activities.map((act) => {
                        const isStudent = act.type === 'STUDENT_FOLLOWUP'
                        return (
                          <View
                            key={act.id}
                            style={[
                              styles.actBox,
                              isStudent ? styles.studentBubble : styles.advisorBubble,
                            ]}
                          >
                            <View style={styles.topRow}>
                              <Badge variant={isStudent ? 'secondary' : 'outline'}>
                                {isStudent
                                  ? 'You'
                                  : act.adminName ?? formatActivityLabel(act.type)}
                              </Badge>
                              <Text maxFontSizeMultiplier={2} style={styles.date}>
                                {formatDateTime(act.createdAt)}
                              </Text>
                            </View>
                            {!isStudent && act.adminName ? (
                              <Text maxFontSizeMultiplier={2} style={styles.authorLine}>
                                {formatActivityLabel(act.type)}
                              </Text>
                            ) : null}
                            {act.notes ? (
                              <Text maxFontSizeMultiplier={2} style={styles.actNotes}>
                                {act.notes}
                              </Text>
                            ) : null}
                            {act.attachments && act.attachments.length > 0 ? (
                              <View style={styles.attachmentsList}>
                                {act.attachments.map((att, attIdx) => (
                                  <Pressable
                                    key={`${att.url}-${attIdx}`}
                                    accessibilityRole="link"
                                    accessibilityLabel={`Open attachment ${att.name}`}
                                    style={({ pressed }) => [
                                      styles.attachmentChip,
                                      pressed && styles.pressed,
                                    ]}
                                    onPress={() => Linking.openURL(att.url)}
                                  >
                                    <FileText size={14} color={colors.accent} />
                                    <Text
                                      maxFontSizeMultiplier={2}
                                      style={styles.attachmentName}
                                      numberOfLines={1}
                                    >
                                      {att.name}
                                    </Text>
                                    {att.size ? (
                                      <Text maxFontSizeMultiplier={2} style={styles.attachmentSize}>
                                        {formatFileSize(att.size)}
                                      </Text>
                                    ) : null}
                                  </Pressable>
                                ))}
                              </View>
                            ) : null}
                          </View>
                        )
                      })}
                    </>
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

                  {pendingAttachments.length > 0 ? (
                    <View style={styles.pendingAttachmentsWrap}>
                      {pendingAttachments.map((item) => (
                        <View key={item.id} style={styles.pendingAttachmentRow}>
                          <FileText size={14} color={colors.foreground} />
                          <View style={styles.pendingAttachmentInfo}>
                            <Text
                              maxFontSizeMultiplier={2}
                              style={styles.pendingAttachmentName}
                              numberOfLines={1}
                            >
                              {item.name}
                            </Text>
                            {item.status === 'uploading' ? (
                              <Text maxFontSizeMultiplier={2} style={styles.pendingStatus}>
                                Uploading {item.progress}%
                              </Text>
                            ) : item.status === 'error' ? (
                              <Text maxFontSizeMultiplier={2} style={styles.pendingError}>
                                {item.error ?? 'Upload failed'}
                              </Text>
                            ) : null}
                          </View>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Remove attachment ${item.name}`}
                            hitSlop={8}
                            style={styles.removeBtn}
                            onPress={() => handleRemovePendingAttachment(item.id)}
                          >
                            <X size={15} color={colors.mutedForeground} />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <View style={styles.composerActions}>
                    <Button
                      variant="outline"
                      style={[styles.touchBtn, styles.attachBtn]}
                      disabled={isSending}
                      accessibilityLabel="Attach a document or image"
                      onPress={handleAttachFiles}
                    >
                      <Paperclip size={16} color={colors.foreground} />
                      <Text maxFontSizeMultiplier={2} style={styles.attachBtnText}>
                        Attach
                      </Text>
                    </Button>
                    <Button
                      variant="accent"
                      style={[styles.touchBtn, styles.sendBtn]}
                      loading={isSending}
                      accessibilityLabel="Send follow-up note to your advisor"
                      onPress={() => form.handleSubmit(handleFollowUp)()}
                    >
                      <Send size={15} color={colors.accentForeground} />
                      <Text maxFontSizeMultiplier={2} style={styles.sendBtnText}>
                        Send Follow-Up
                      </Text>
                    </Button>
                  </View>
                </CardContent>
              </Card>
            </>
          )}
        </KeyboardAwareScrollView>
      </SafeAreaView>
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
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 40, gap: 18 },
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
  progressBody: { gap: 10 },
  visibleNoteBox: {
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    gap: 4,
  },
  visibleNoteLabel: { fontSize: 12, fontWeight: '700', color: colors.secondaryForeground },
  visibleNoteText: { fontSize: 13.5, lineHeight: 19, color: colors.foreground },
  datesBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    gap: 6,
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  dateLabel: { fontSize: 12.5, fontWeight: '700', color: colors.foreground },
  dateValue: { fontSize: 12.5, color: colors.mutedForeground },
  paymentRow: {
    paddingTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  paymentInfo: { flex: 1, gap: 2 },
  paymentTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground },
  paymentMeta: { fontSize: 12.5, color: colors.mutedForeground },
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
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: 12,
    gap: 6,
  },
  studentBubble: {
    backgroundColor: colors.secondary,
    borderColor: colors.border,
    marginLeft: 16,
  },
  advisorBubble: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    marginRight: 16,
  },
  date: { fontSize: 11.5, color: colors.mutedForeground },
  authorLine: { fontSize: 12, fontWeight: '600', color: colors.mutedForeground },
  actNotes: { fontSize: 13.5, lineHeight: 19, color: colors.foreground },
  attachmentsList: { gap: 6, marginTop: 4 },
  attachmentChip: {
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
  attachmentName: { flex: 1, fontSize: 12.5, fontWeight: '600', color: colors.foreground },
  attachmentSize: { fontSize: 11.5, color: colors.mutedForeground },
  followForm: { gap: 12 },
  pendingAttachmentsWrap: { gap: 6 },
  pendingAttachmentRow: {
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  pendingAttachmentInfo: { flex: 1, gap: 2 },
  pendingAttachmentName: { fontSize: 12.5, fontWeight: '600', color: colors.foreground },
  pendingStatus: { fontSize: 11.5, color: colors.accent },
  pendingError: { fontSize: 11.5, color: colors.destructive },
  removeBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerActions: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  attachBtn: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
  },
  attachBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  sendBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  sendBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.accentForeground,
  },
  pressed: { opacity: 0.85 },
})
