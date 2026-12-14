import { useEffect, useMemo } from 'react'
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
import { formatDate, formatDateTime } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const appointmentSchema = z.object({
  type: z.enum([
    'Initial Consultation',
    'Document Review',
    'Visa Guidance',
    'University Selection',
  ]),
  locationType: z.enum(['VIRTUAL', 'PHYSICAL']),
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

const LOCATION_TYPES: { label: string; value: 'VIRTUAL' | 'PHYSICAL' }[] = [
  { label: 'Virtual (Online Meeting)', value: 'VIRTUAL' },
  { label: 'Physical (In-Person Office)', value: 'PHYSICAL' },
]

function buildUpcomingDates(days = 7): { isoDate: string; label: string }[] {
  const result: { isoDate: string; label: string }[] = []
  const now = Date.now()
  for (let i = 1; i <= days; i++) {
    const d = new Date(now + i * 24 * 60 * 60 * 1000)
    const isoDate = d.toISOString().slice(0, 10)
    result.push({
      isoDate,
      label: i === 1 ? `Tomorrow (${formatDate(isoDate)})` : formatDate(isoDate),
    })
  }
  return result
}

export function BookAppointmentForm({
  selectedDate,
  onDateChange,
  slots,
  isPending,
  isSlotsLoading = false,
  isSlotsError = false,
  onRetrySlots,
  onSubmit,
}: {
  selectedDate: string
  onDateChange: (date: string) => void
  slots: { iso: string; available: boolean }[]
  isPending: boolean
  isSlotsLoading?: boolean
  isSlotsError?: boolean
  onRetrySlots?: () => void
  onSubmit: (values: AppointmentFormValues) => Promise<void>
}) {
  const dateOptions = useMemo(() => buildUpcomingDates(7), [])

  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      type: 'Initial Consultation',
      locationType: 'VIRTUAL',
      scheduledAt: '',
      notes: '',
    },
  })

  useEffect(() => {
    form.setValue('scheduledAt', '')
  }, [selectedDate, form])

  const handleBook = async (values: AppointmentFormValues) => {
    await onSubmit(values)
    form.reset({
      type: 'Initial Consultation',
      locationType: 'VIRTUAL',
      scheduledAt: '',
      notes: '',
    })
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

        <FormSelect
          control={form.control}
          name="locationType"
          label="Session Format"
          required
          options={LOCATION_TYPES}
        />

        <FormField label="Preferred Date" required>
          <View style={styles.slotsGrid}>
            {dateOptions.map((item) => {
              const active = selectedDate === item.isoDate
              return (
                <Pressable
                  key={item.isoDate}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Select date ${item.label}`}
                  style={({ pressed }) => [
                    styles.slotChip,
                    active && styles.slotActive,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => onDateChange(item.isoDate)}
                >
                  <Text
                    maxFontSizeMultiplier={2}
                    style={[styles.slotText, active && styles.slotTextActive]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </FormField>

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
                  No consultation slots are open for {formatDate(selectedDate)}. Try another date.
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

