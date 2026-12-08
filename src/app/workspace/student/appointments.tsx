import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useAppointmentSlots,
  useBookAppointment,
  useCancelAppointment,
  useStudentAppointments,
} from '@/api/studentApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'
import { BookAppointmentForm, type AppointmentFormValues } from './_components/BookAppointmentForm'

export default function StudentAppointmentsScreen() {
  const { user } = useAuth()
  const slotsQuery = useAppointmentSlots()
  const listQuery = useStudentAppointments(user?.id ?? '')
  const bookMutation = useBookAppointment(user?.id ?? '', user?.name ?? 'Student')
  const cancelMutation = useCancelAppointment(user?.id ?? '')

  const handleBook = async (values: AppointmentFormValues) => {
    try {
      await bookMutation.mutateAsync({
        scheduledAt: values.scheduledAt,
        type: values.type,
        notes: values.notes ?? '',
      })
      Alert.alert('Booked', 'Your consultation request has been submitted.')
    } catch (err) {
      Alert.alert('Booking Failed', err instanceof Error ? err.message : 'Unable to book slot')
    }
  }

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <ScreenHeader eyebrow="Consultations" title="Appointments" showBack />

          <BookAppointmentForm
            slots={slotsQuery.data ?? []}
            isPending={bookMutation.isPending}
            onSubmit={handleBook}
          />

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
  list: { gap: 10 },
  aptBox: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  aptTitle: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  aptSub: { fontSize: 12.5, color: colors.mutedForeground },
})
