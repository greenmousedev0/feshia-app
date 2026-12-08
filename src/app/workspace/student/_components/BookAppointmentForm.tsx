import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import type { Appointment } from '@/api/types'
import { FormSelect } from '@/components/forms/FormSelect'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { formatDateTime } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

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
  isSlotsLoading = false,
  isSlotsError = false,
  onRetrySlots,
  onSubmit,
}: {
  slots: { iso: string; available: boolean }[]
  isPending: boolean
  isSlotsLoading?: boolean
  isSlotsError?: boolean
  onRetrySlots?: () => void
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
              {isSlotsLoading ? (
                <Text maxFontSizeMultiplier={2} style={styles.slotStatusText}>
                  Loading available consultation slots...
                </Text>
              ) : isSlotsError ? (
                <View style={styles.slotErrorBox}>
                  <Text maxFontSizeMultiplier={2} style={styles.slotStatusText}>
                    Could not load available slots.
                  </Text>
                  {onRetrySlots ? (
                    <Button
                      size="sm"
                      variant="outline"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading available time slots"
                      onPress={onRetrySlots}
                    >
                      Retry Slots
                    </Button>
                  ) : null}
                </View>
              ) : slots.length === 0 ? (
                <Text maxFontSizeMultiplier={2} style={styles.slotStatusText}>
                  No consultation slots are currently open. Please check back soon.
                </Text>
              ) : (
                <View style={styles.slotsGrid}>
                  {slots.map((slot) => {
                    const active = field.value === slot.iso
                    const label = formatDateTime(slot.iso)
                    return (
                      <Pressable
                        key={slot.iso}
                        disabled={!slot.available}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active, disabled: !slot.available }}
                        accessibilityLabel={`${label}${
                          !slot.available ? ', unavailable' : active ? ', selected' : ', available'
                        }`}
                        style={({ pressed }) => [
                          styles.slotChip,
                          !slot.available && styles.slotDisabled,
                          active && styles.slotActive,
                          pressed && slot.available && styles.pressed,
                        ]}
                        onPress={() => field.onChange(slot.iso)}
                      >
                        <Text
                          maxFontSizeMultiplier={2}
                          style={[
                            styles.slotText,
                            !slot.available && styles.slotTextDisabled,
                            active && styles.slotTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>
              )}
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
          style={styles.touchBtn}
          loading={isPending}
          accessibilityLabel="Confirm consultation booking"
          onPress={() => form.handleSubmit(handleBook)()}
        >
          Confirm Booking
        </Button>
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  touchBtn: { minHeight: MIN_TAP },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: 'center',
    flexShrink: 1,
  },
  slotActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  slotDisabled: {
    opacity: 0.55,
    backgroundColor: colors.muted,
    borderColor: colors.border,
  },
  slotText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  slotTextActive: {
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  slotTextDisabled: {
    color: colors.mutedForeground,
    textDecorationLine: 'line-through',
  },
  slotStatusText: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedForeground,
    paddingVertical: 6,
  },
  slotErrorBox: {
    gap: 8,
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  pressed: { opacity: 0.85 },
})

