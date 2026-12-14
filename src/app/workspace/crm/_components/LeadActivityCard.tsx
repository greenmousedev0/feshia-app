import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  CalendarClock,
  Eye,
  EyeOff,
  FileText,
  MessageSquarePlus,
  Paperclip,
  X,
} from 'lucide-react-native'
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native'
import { extract_message } from '@/api/client'
import type { ActivityAttachment, LeadActivity } from '@/api/types'
import {
  toActivityAttachment,
  uploadMediaFilesSettled,
  type UploadFileInput,
} from '@/api/uploadsApi'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card'
import { formatDateTime } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const activitySchema = z.object({
  type: z.enum(['CALL', 'NOTE', 'MEETING', 'EMAIL']),
  notes: z.string().trim().min(3, 'Enter activity notes'),
})

export type LeadActivityValues = z.infer<typeof activitySchema>

export interface LeadActivitySubmitPayload extends LeadActivityValues {
  isInternal: boolean
  attachments?: ActivityAttachment[]
}

interface PendingAttachmentItem {
  id: string
  name: string
  file: UploadFileInput
  status: 'pending' | 'uploading' | 'success' | 'error'
  progress: number
  uploaded?: ActivityAttachment
  error?: string
}

const ACTIVITY_TYPES: { label: string; value: LeadActivityValues['type'] }[] = [
  { label: 'Call', value: 'CALL' },
  { label: 'Note', value: 'NOTE' },
  { label: 'Meeting', value: 'MEETING' },
  { label: 'Email', value: 'EMAIL' },
]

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
    // Native picker unavailable in this build
  }

  Alert.alert(
    'Attachments Unavailable',
    'Document picking is not available in this build. You can still log your activity note.',
  )
  return []
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function LeadActivityCard({
  activities,
  studentName,
  isPending,
  locked = false,
  onAddActivity,
}: {
  activities: LeadActivity[]
  studentName: string
  isPending: boolean
  locked?: boolean
  onAddActivity: (values: LeadActivitySubmitPayload) => Promise<void>
}) {
  const [isInternal, setIsInternal] = useState(true)
  const [pendingAttachments, setPendingAttachments] = useState<
    PendingAttachmentItem[]
  >([])
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false)

  const form = useForm<LeadActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: { type: 'CALL', notes: '' },
  })

  const selectedType = form.watch('type')

  const handleAttachFiles = async () => {
    const picked = await pickAttachmentFiles()
    if (picked.length === 0) return
    setPendingAttachments((prev) => [
      ...prev,
      ...picked.map((item, idx) => ({
        id: `crm-att-${Date.now()}-${idx}`,
        name: item.name,
        file: item.file,
        status: 'pending' as const,
        progress: 0,
      })),
    ])
  }

  const handleRemoveAttachment = (attId: string) => {
    setPendingAttachments((prev) => prev.filter((item) => item.id !== attId))
  }

  const handleAdd = async (values: LeadActivityValues) => {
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
            onStateChange: (states) => {
              setPendingAttachments((prev) =>
                prev.map((item) => {
                  const uploadIdx = needUpload.findIndex(
                    (n) => n.id === item.id,
                  )
                  if (uploadIdx === -1) return item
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

        const failedCount = settled.filter(
          (r) => r.status === 'rejected',
        ).length
        if (failedCount > 0) {
          Alert.alert(
            'Attachment Upload Failed',
            `${failedCount} attachment(s) failed to upload. Remove failed files or try again.`,
          )
          return
        }

        const newlyUploaded = settled.map((res, idx) => {
          const fulfilled = res as PromiseFulfilledResult<
            Parameters<typeof toActivityAttachment>[0]
          >
          return toActivityAttachment(fulfilled.value, needUpload[idx].file)
        })
        finalAttachments = [...finalAttachments, ...newlyUploaded]
      } catch (err) {
        Alert.alert(
          'Upload Failed',
          extract_message(err, 'Unable to upload attachments.'),
        )
        return
      } finally {
        setIsUploadingAttachments(false)
      }
    }

    await onAddActivity({
      ...values,
      isInternal,
      attachments: finalAttachments.length > 0 ? finalAttachments : undefined,
    })
    form.reset({ type: values.type, notes: '' })
    setPendingAttachments([])
  }

  const busy = isPending || isUploadingAttachments

  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity Chat & Timeline ({activities.length})</CardTitle>
        <CardDescription>
          Student messages appear in pink bubbles. Internal notes are staff-only and never visible to students.
        </CardDescription>
      </CardHeader>
      <CardContent style={styles.form}>
        {activities.length === 0 ? (
          <View style={styles.emptyTimeline}>
            <Text maxFontSizeMultiplier={2} style={styles.emptyTitle}>
              No activity logged yet
            </Text>
            <Text maxFontSizeMultiplier={2} style={styles.emptyDesc}>
              Log your first call, note, meeting, or student update below to start the timeline.
            </Text>
          </View>
        ) : (
          <View style={styles.timeline}>
            {activities.map((a) => {
              const isStudentMessage =
                a.type === 'STUDENT_FOLLOWUP' ||
                (Boolean(a.studentId) && !a.adminId)
              const senderLabel = isStudentMessage
                ? studentName
                : a.adminName ?? 'Advisor'

              return (
                <View
                  key={a.id}
                  style={[
                    styles.bubbleWrap,
                    isStudentMessage
                      ? styles.bubbleWrapStudent
                      : styles.bubbleWrapRep,
                  ]}
                >
                  <View
                    style={[
                      styles.actBox,
                      isStudentMessage
                        ? styles.studentBubble
                        : a.isInternal
                          ? styles.internalBubble
                          : styles.repBubble,
                    ]}
                  >
                    <View style={styles.topRow}>
                      <View style={styles.badgeGroup}>
                        <Text
                          maxFontSizeMultiplier={2}
                          style={[
                            styles.senderName,
                            isStudentMessage && styles.studentSenderName,
                          ]}
                        >
                          {senderLabel}
                        </Text>
                        <Badge
                          variant={isStudentMessage ? 'default' : 'secondary'}
                        >
                          {a.type.replace(/_/g, ' ')}
                        </Badge>
                        {a.isInternal ? (
                          <Badge variant="warning">Internal (Staff Only)</Badge>
                        ) : (
                          <Badge variant="outline">Student Visible</Badge>
                        )}
                      </View>
                      <Text maxFontSizeMultiplier={2} style={styles.date}>
                        {formatDateTime(a.createdAt)}
                      </Text>
                    </View>

                    <Text maxFontSizeMultiplier={2} style={styles.actNote}>
                      {a.notes}
                    </Text>

                    {a.attachments && a.attachments.length > 0 ? (
                      <View style={styles.attachmentsList}>
                        {a.attachments.map((att, idx) => (
                          <Pressable
                            key={`${a.id}-att-${idx}`}
                            accessibilityRole="link"
                            accessibilityLabel={`Open attachment ${att.name}`}
                            onPress={() => {
                              Linking.openURL(att.url).catch(() => {
                                Alert.alert(
                                  'Unable to Open',
                                  'Could not open attachment URL.',
                                )
                              })
                            }}
                            style={({ pressed }) => [
                              styles.attachmentChip,
                              pressed && styles.pressed,
                            ]}
                          >
                            <FileText size={13} color={colors.accent} />
                            <Text
                              maxFontSizeMultiplier={2}
                              numberOfLines={1}
                              style={styles.attachmentChipText}
                            >
                              {att.name}
                              {att.size ? ` (${formatFileSize(att.size)})` : ''}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}

                    {a.followUpAt ? (
                      <View style={styles.followUpRow}>
                        <CalendarClock size={12} color={colors.warning} />
                        <Text maxFontSizeMultiplier={2} style={styles.followUpText}>
                          Follow-up: {formatDateTime(a.followUpAt)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              )
            })}
          </View>
        )}

        {!locked ? (
          <View style={styles.composerBox}>
            <View style={styles.typeField}>
              <Text maxFontSizeMultiplier={2} style={styles.fieldLabel}>
                Activity Type
              </Text>
              <View style={styles.typeRow}>
                {ACTIVITY_TYPES.map((opt) => {
                  const active = selectedType === opt.value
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
                        styles.typeChip,
                        active && styles.typeChipActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        maxFontSizeMultiplier={2}
                        style={[
                          styles.typeChipText,
                          active && styles.typeChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            </View>

            <View style={styles.internalRow}>
              <View style={styles.internalLabelGroup}>
                {isInternal ? (
                  <EyeOff size={16} color={colors.warning} />
                ) : (
                  <Eye size={16} color={colors.success} />
                )}
                <View style={styles.internalTextWrap}>
                  <Text maxFontSizeMultiplier={2} style={styles.internalTitle}>
                    {isInternal ? 'Internal Note (Staff Only)' : 'Visible to Student'}
                  </Text>
                  <Text maxFontSizeMultiplier={2} style={styles.internalSub}>
                    {isInternal
                      ? 'Hidden from the student portal.'
                      : 'Appears in the student enquiry chat.'}
                  </Text>
                </View>
              </View>
              <Switch
                value={isInternal}
                onValueChange={setIsInternal}
                accessibilityLabel="Toggle internal staff-only activity"
                trackColor={{ false: colors.successBorder, true: colors.warningBorder }}
                thumbColor={isInternal ? colors.warning : colors.success}
              />
            </View>

            <FormTextArea
              control={form.control}
              name="notes"
              label={isInternal ? 'Internal Activity Note' : 'Message to Student'}
              required
              placeholder="Log call outcome, meeting note, or reply to student..."
            />

            {pendingAttachments.length > 0 ? (
              <View style={styles.pendingList}>
                {pendingAttachments.map((att) => (
                  <View key={att.id} style={styles.pendingItem}>
                    <FileText size={14} color={colors.mutedForeground} />
                    <View style={styles.pendingMeta}>
                      <Text
                        maxFontSizeMultiplier={2}
                        numberOfLines={1}
                        style={styles.pendingName}
                      >
                        {att.name}
                      </Text>
                      <Text maxFontSizeMultiplier={2} style={styles.pendingStatus}>
                        {att.status === 'uploading'
                          ? `Uploading ${att.progress}%`
                          : att.status === 'success'
                            ? 'Uploaded'
                            : att.status === 'error'
                              ? att.error ?? 'Failed'
                              : 'Ready to upload'}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${att.name}`}
                      onPress={() => handleRemoveAttachment(att.id)}
                      style={styles.removeAttBtn}
                    >
                      <X size={15} color={colors.mutedForeground} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.actionRow}>
              <Button
                size="sm"
                variant="outline"
                style={styles.attachBtn}
                icon={<Paperclip size={15} color={colors.foreground} />}
                disabled={busy}
                accessibilityLabel="Attach files to activity"
                onPress={handleAttachFiles}
              >
                Attach File
              </Button>
              <Button
                size="sm"
                variant="primary"
                style={styles.submitBtn}
                icon={
                  <MessageSquarePlus size={15} color={colors.primaryForeground} />
                }
                loading={busy}
                disabled={busy}
                accessibilityLabel={
                  isInternal ? 'Add Internal Activity' : 'Send Student Reply'
                }
                onPress={() => form.handleSubmit(handleAdd)()}
              >
                {isInternal ? 'Add Internal' : 'Send Reply'}
              </Button>
            </View>
          </View>
        ) : null}
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  emptyTimeline: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    padding: 14,
    gap: 4,
  },
  emptyTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  emptyDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  timeline: {
    gap: 10,
  },
  bubbleWrap: {
    width: '100%',
  },
  bubbleWrapStudent: {
    alignItems: 'flex-start',
  },
  bubbleWrapRep: {
    alignItems: 'flex-end',
  },
  actBox: {
    width: '92%',
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: 12,
    gap: 8,
  },
  studentBubble: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  internalBubble: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
  },
  repBubble: {
    backgroundColor: colors.background,
    borderColor: colors.border,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  badgeGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  senderName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  studentSenderName: {
    color: colors.secondaryForeground,
  },
  date: {
    fontSize: 11,
    color: colors.mutedForeground,
  },
  actNote: {
    fontSize: 13.5,
    lineHeight: 19.5,
    color: colors.foreground,
  },
  attachmentsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  attachmentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  attachmentChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.foreground,
    maxWidth: 200,
  },
  followUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  followUpText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.warning,
  },
  composerBox: {
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  typeField: { gap: 6 },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  typeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    flex: 1,
    minWidth: 72,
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
  typeChipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  typeChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  typeChipTextActive: {
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  internalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    minHeight: MIN_TAP,
  },
  internalLabelGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  internalTextWrap: {
    flex: 1,
    gap: 1,
  },
  internalTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.foreground,
  },
  internalSub: {
    fontSize: 11.5,
    color: colors.mutedForeground,
  },
  pendingList: {
    gap: 6,
  },
  pendingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.muted,
  },
  pendingMeta: {
    flex: 1,
    gap: 1,
  },
  pendingName: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  pendingStatus: {
    fontSize: 11,
    color: colors.mutedForeground,
  },
  removeAttBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  attachBtn: {
    minHeight: MIN_TAP,
  },
  submitBtn: {
    flex: 1,
    minHeight: MIN_TAP,
  },
  pressed: {
    opacity: 0.85,
  },
})
