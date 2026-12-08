import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CalendarClock, MessageSquarePlus } from 'lucide-react-native'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import type { ActivityType, LeadActivity } from '@/api/types'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { formatDateTime } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const activitySchema = z.object({
  type: z.enum(['CALL', 'NOTE', 'MEETING']),
  notes: z.string().min(3, 'Enter activity notes'),
})

export type LeadActivityValues = z.infer<typeof activitySchema>

const ACTIVITY_TYPES: { label: string; value: ActivityType }[] = [
  { label: 'Call', value: 'CALL' },
  { label: 'Note', value: 'NOTE' },
  { label: 'Meeting', value: 'MEETING' },
]

export function LeadActivityCard({
  activities,
  isPending,
  onAddActivity,
}: {
  activities: LeadActivity[]
  isPending: boolean
  onAddActivity: (values: LeadActivityValues) => Promise<void>
}) {
  const form = useForm<LeadActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: { type: 'CALL', notes: '' },
  })

  const selectedType = form.watch('type')

  const handleAdd = async (values: LeadActivityValues) => {
    await onAddActivity(values)
    form.reset({ type: values.type, notes: '' })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log Activity & Timeline ({activities.length})</CardTitle>
        <CardDescription>
          Record internal calls, meeting outcomes, or advisor follow-up notes.
        </CardDescription>
      </CardHeader>
      <CardContent style={styles.form}>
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
                  onPress={() => form.setValue('type', opt.value as LeadActivityValues['type'], { shouldValidate: true })}
                  style={({ pressed }) => [
                    styles.typeChip,
                    active && styles.typeChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    maxFontSizeMultiplier={2}
                    style={[styles.typeChipText, active && styles.typeChipTextActive]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </View>

        <FormTextArea
          control={form.control}
          name="notes"
          label="Activity Note"
          required
          placeholder="Log call outcome, meeting note, or follow-up..."
        />

        <Button
          size="sm"
          variant="outline"
          fullWidth
          style={styles.touchBtn}
          icon={<MessageSquarePlus size={15} color={colors.foreground} />}
          loading={isPending}
          accessibilityLabel="Add Internal Activity"
          onPress={() => form.handleSubmit(handleAdd)()}
        >
          Add Internal Activity
        </Button>

        {activities.length === 0 ? (
          <View style={styles.emptyTimeline}>
            <Text maxFontSizeMultiplier={2} style={styles.emptyTitle}>
              No activity logged yet
            </Text>
            <Text maxFontSizeMultiplier={2} style={styles.emptyDesc}>
              Log your first call, note, or meeting above to build the lead timeline.
            </Text>
          </View>
        ) : (
          <View style={styles.timeline}>
            {activities.map((a) => (
              <View key={a.id} style={styles.actBox}>
                <View style={styles.topRow}>
                  <View style={styles.badgeGroup}>
                    <Badge variant={a.type === 'STUDENT_FOLLOWUP' ? 'info' : 'secondary'}>
                      {a.type.replace(/_/g, ' ')}
                    </Badge>
                    <Badge variant="outline">
                      {a.isInternal ? 'Internal' : 'Visible'}
                    </Badge>
                  </View>
                  <Text maxFontSizeMultiplier={2} style={styles.date}>
                    {formatDateTime(a.createdAt)}
                  </Text>
                </View>

                <Text maxFontSizeMultiplier={2} style={styles.actNote}>
                  {a.notes}
                </Text>

                {a.adminName || a.followUpAt ? (
                  <View style={styles.footerRow}>
                    {a.adminName ? (
                      <Text maxFontSizeMultiplier={2} style={styles.authorText}>
                        By {a.adminName}
                      </Text>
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
                ) : null}
              </View>
            ))}
          </View>
        )}
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 12 },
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
    minWidth: 88,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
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
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  typeChipTextActive: {
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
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
    marginTop: 2,
  },
  actBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    padding: 12,
    gap: 8,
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
  date: {
    fontSize: 11.5,
    color: colors.mutedForeground,
  },
  actNote: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.foreground,
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  authorText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.mutedForeground,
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
  pressed: {
    opacity: 0.85,
  },
})
