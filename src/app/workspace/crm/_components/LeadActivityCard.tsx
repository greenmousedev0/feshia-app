import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { StyleSheet, Text, View } from 'react-native'
import type { ActivityType, LeadActivity } from '@/api/types'
import { FormSelect } from '@/components/forms/FormSelect'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { formatDateTime } from '@/lib/utils'
import { colors } from '@/theme/tokens'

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

  const handleAdd = async (values: LeadActivityValues) => {
    await onAddActivity(values)
    form.reset({ type: values.type, notes: '' })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log Activity & Timeline ({activities.length})</CardTitle>
      </CardHeader>
      <CardContent style={styles.form}>
        <FormSelect
          control={form.control}
          name="type"
          label="Activity Type"
          options={ACTIVITY_TYPES}
        />
        <FormTextArea
          control={form.control}
          name="notes"
          label="Activity Note"
          required
          placeholder="Log call outcome, meeting note, or follow-up..."
        />
        <Button
          variant="outline"
          loading={isPending}
          onPress={() => form.handleSubmit(handleAdd)()}
        >
          Add Internal Activity
        </Button>

        {activities.map((a) => (
          <View key={a.id} style={styles.actBox}>
            <View style={styles.topRow}>
              <Badge variant="secondary">{a.type}</Badge>
              <Text style={styles.date}>{formatDateTime(a.createdAt)}</Text>
            </View>
            <Text style={styles.actNote}>{a.notes}</Text>
          </View>
        ))}
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  actBox: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, gap: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  date: { fontSize: 11, color: colors.mutedForeground },
  actNote: { fontSize: 12.5, color: colors.foreground },
})
