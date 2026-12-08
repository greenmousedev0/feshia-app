import { useState } from 'react'
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useAppointmentSlots,
  useBookAppointment,
  useCancelAppointment,
  useStudentAppointments,
} from '@/api/studentApi'
import type { Appointment } from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { TextArea } from '@/components/ui/Input'
import { SelectModal } from '@/components/ui/SelectModal'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const APPOINTMENT_TYPES: { label: string; value: Appointment['type'] }[] = [
  { label: 'Initial Consultation', value: 'Initial Consultation' },
  { label: 'Document Review', value: 'Document Review' },
  { label: 'Visa Guidance', value: 'Visa Guidance' },
  { label: 'University Selection', value: 'University Selection' },
]

export default function StudentAppointmentsScreen() {
  const { user } = useAuth()
  const slotsQuery = useAppointmentSlots()
  const listQuery = useStudentAppointments(user?.id ?? '')
  const bookMutation = useBookAppointment(user?.id ?? '', user?.name ?? 'Student')
  const cancelMutation = useCancelAppointment(user?.id ?? '')

  const [selectedSlot, setSelectedSlot] = useState('')
  const [type, setType] = useState<Appointment['type']>('Initial Consultation')
  const [notes, setNotes] = useState('')

  const handleBook = async () => {
    if (!selectedSlot) {
      Alert.alert('Select Slot', 'Please choose an available date and time slot.')
      return
    }
    try {
      await bookMutation.mutateAsync({ scheduledAt: selectedSlot, type, notes })
      setSelectedSlot('')
      setNotes('')
      Alert.alert('Booked', 'Your consultation request has been submitted.')
    } catch (err) {
      Alert.alert('Booking Failed', err instanceof Error ? err.message : 'Unable to book slot')
    }
  }

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader eyebrow="Consultations" title="Appointments" showBack />

          <Card>
            <CardHeader>
              <CardTitle>Book a Consultation Slot</CardTitle>
            </CardHeader>
            <CardContent style={styles.form}>
              <FormField label="Consultation Type">
                <SelectModal
                  title="Consultation Type"
                  value={type}
                  options={APPOINTMENT_TYPES}
                  onValueChange={(v) => setType(v as Appointment['type'])}
                />
              </FormField>

              <Text style={styles.slotHeading}>Available Time Slots</Text>
              <View style={styles.slotsGrid}>
                {(slotsQuery.data ?? []).map((slot) => {
                  const active = selectedSlot === slot.iso
                  return (
                    <Pressable
                      key={slot.iso}
                      disabled={!slot.available}
                      style={[
                        styles.slotChip,
                        !slot.available && styles.slotDisabled,
                        active && styles.slotActive,
                      ]}
                      onPress={() => setSelectedSlot(slot.iso)}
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

              <FormField label="Session Notes">
                <TextArea
                  placeholder="Topics you want to cover..."
                  value={notes}
                  onChangeText={setNotes}
                />
              </FormField>

              <Button variant="accent" loading={bookMutation.isPending} onPress={handleBook}>
                Confirm Booking
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>My Appointments</CardTitle>
            </CardHeader>
            <CardContent style={styles.list}>
              {listQuery.isLoading ? (
                <LoadingState label="Loading appointments..." />
              ) : (
                (listQuery.data ?? []).map((apt) => (
                  <View key={apt.id} style={styles.aptBox}>
                    <View style={styles.topRow}>
                      <Text style={styles.aptTitle}>{apt.type}</Text>
                      <StatusBadge status={apt.status} />
                    </View>
                    <Text style={styles.aptSub}>{formatDateTime(apt.scheduledAt)}</Text>
                    {apt.notes ? <Text style={styles.aptSub}>{apt.notes}</Text> : null}
                    {apt.status !== 'CANCELLED' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={cancelMutation.isPending}
                        onPress={() => cancelMutation.mutate(apt.id)}
                      >
                        Cancel Appointment
                      </Button>
                    ) : null}
                  </View>
                ))
              )}
            </CardContent>
          </Card>
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  form: { gap: 12 },
  slotHeading: { fontSize: 13, fontWeight: '600', color: colors.foreground },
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
  list: { gap: 10 },
  aptBox: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  aptTitle: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  aptSub: { fontSize: 12.5, color: colors.mutedForeground },
})
