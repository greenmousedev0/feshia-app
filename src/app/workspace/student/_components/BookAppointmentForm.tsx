import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { Appointment } from '@/api/types'
import { FormSelect } from '@/components/forms/FormSelect'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { formatDateTime } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const appointmentSchema = z.object({
  type: z.enum([
    'Initial Consultation',
    'Document Review',
    'Visa Guidance',
    'University Selection',
  ]),
  scheduledAt: z.string().min(1, 'Please select an available time slot'),
  notes: z.string().optional(),
})

export type AppointmentFormValues = z.infer<typeof appointmentSchema>

const APPOINTMENT_TYPES: { label: string; value: Appointment['type'] }[] = [
  { label: 'Initial Consultation', value: 'Initial Consultation' },
  { label: 'Document Review', value: 'Document Review' },
  { label: 'Visa Guidance', value: 'Visa Guidance' },
  { label: 'University Selection', value: 'University Selection' },
]

export function BookAppointmentForm({
  slots,
  isPending,
  onSubmit,
}: {
  slots: { iso: string; available: boolean }[]
  isPending: boolean
  onSubmit: (values: AppointmentFormValues) => Promise<void>
}) {
  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      type: 'Initial Consultation',
      scheduledAt: '',
      notes: '',
    },
  })

  const handleBook = async (values: AppointmentFormValues) => {
    await onSubmit(values)
    form.reset({ type: 'Initial Consultation', scheduledAt: '', notes: '' })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Book a Consultation Slot</CardTitle>
      </CardHeader>
      <CardContent style={styles.form}>
        <FormSelect
          control={form.control}
          name="type"
          label="Consultation Type"
          required
          options={APPOINTMENT_TYPES}
        />

        <Controller
          control={form.control}
          name="scheduledAt"
          render={({ field, fieldState }) => (
            <FormField
              label="Available Time Slots"
              required
              error={fieldState.error?.message}
            >
              <View style={styles.slotsGrid}>
                {slots.map((slot) => {
                  const active = field.value === slot.iso
                  return (
                    <Pressable
                      key={slot.iso}
                      disabled={!slot.available}
                      style={[
                        styles.slotChip,
                        !slot.available && styles.slotDisabled,
                        active && styles.slotActive,
                      ]}
                      onPress={() => field.onChange(slot.iso)}
                    >
                      <Text
                        style={[
                          styles.slotText,
                          !slot.available && styles.slotTextDisabled,
                          active && styles.slotTextActive,
                        ]}
                      >
                        {formatDateTime(slot.iso)}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            </FormField>
          )}
        />

        <FormTextArea
          control={form.control}
          name="notes"
          label="Session Notes"
          placeholder="Topics you want to cover..."
        />

        <Button
          variant="accent"
          loading={isPending}
          onPress={() => form.handleSubmit(handleBook)()}
        >
          Confirm Booking
        </Button>
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  slotActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  slotDisabled: { opacity: 0.4, backgroundColor: colors.muted },
  slotText: { fontSize: 12, fontWeight: '600', color: colors.foreground },
  slotTextActive: { color: '#FFFFFF' },
  slotTextDisabled: { textDecorationLine: 'line-through' },
})
