import { Alert, Platform, StyleSheet, Text, View } from 'react-native'
import {
  useAppointmentSlots,
  useBookAppointment,
  useCancelAppointment,
  useStudentAppointments,
} from '@/api/studentApi'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'
import { BookAppointmentForm, type AppointmentFormValues } from './_components/BookAppointmentForm'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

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
      throw err
    }
  }

  const handleCancel = async (appointmentId: string) => {
    try {
      await cancelMutation.mutateAsync(appointmentId)
    } catch (err) {
      Alert.alert(
        'Cancellation Failed',
        err instanceof Error ? err.message : 'Unable to cancel appointment',
      )
    }
  }

  const appointments = listQuery.data ?? []

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <KeyboardAwareScreen>
        <ScreenHeader
          title="Appointments"
          description="Schedule a 1-on-1 session or manage upcoming advisor consultations."
          showBack
        />

        <BookAppointmentForm
          slots={slotsQuery.data ?? []}
          isPending={bookMutation.isPending}
          isSlotsLoading={slotsQuery.isLoading}
          isSlotsError={slotsQuery.isError}
          onRetrySlots={() => slotsQuery.refetch()}
          onSubmit={handleBook}
        />

        <Card>
          <CardHeader>
            <View style={styles.headerRow}>
              <CardTitle>My Appointments</CardTitle>
              <Text maxFontSizeMultiplier={2} style={styles.countText}>
                {appointments.length} total
              </Text>
            </View>
          </CardHeader>
          <CardContent style={styles.list}>
            {listQuery.isLoading ? (
              <LoadingState label="Loading appointments..." />
            ) : listQuery.isError ? (
              <View style={styles.inlineState}>
                <Text maxFontSizeMultiplier={2} style={styles.inlineTitle}>
                  Unable to load appointments
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.aptSub}>
                  Please check your connection and try again.
                </Text>
                <Button
                  size="sm"
                  variant="accent"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading your appointments"
                  onPress={() => listQuery.refetch()}
                >
                  Retry
                </Button>
              </View>
            ) : appointments.length === 0 ? (
              <View style={styles.inlineState}>
                <Text maxFontSizeMultiplier={2} style={styles.inlineTitle}>
                  No appointments scheduled
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.aptSub}>
                  Select a consultation type and an available time slot above to book your session.
                </Text>
              </View>
            ) : (
              appointments.map((apt) => {
                const formattedTime = formatDateTime(apt.scheduledAt)
                const isCancellingThis =
                  cancelMutation.isPending && cancelMutation.variables === apt.id
                return (
                  <View key={apt.id} style={styles.aptBox}>
                    <View style={styles.topRow}>
                      <Text maxFontSizeMultiplier={2} style={styles.aptTitle}>
                        {apt.type}
                      </Text>
                      <StatusBadge status={apt.status} />
                    </View>
                    <Text maxFontSizeMultiplier={2} style={styles.aptTime}>
                      {formattedTime}
                    </Text>
                    <Text maxFontSizeMultiplier={2} style={styles.aptSub}>
                      Advisor: {apt.adminName ?? 'Pending assignment'}
                    </Text>
                    {apt.notes ? (
                      <Text maxFontSizeMultiplier={2} style={styles.aptNotes}>
                        {apt.notes}
                      </Text>
                    ) : null}
                    {apt.status !== 'CANCELLED' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        style={styles.touchBtn}
                        loading={isCancellingThis}
                        accessibilityLabel={`Cancel ${apt.type} appointment on ${formattedTime}`}
                        onPress={() => handleCancel(apt.id)}
                      >
                        Cancel Appointment
                      </Button>
                    ) : null}
                  </View>
                )
              })
            )}
          </CardContent>
        </Card>
      </KeyboardAwareScreen>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  countText: { fontSize: 12.5, fontWeight: '600', color: colors.mutedForeground },
  list: { gap: 10 },
  touchBtn: { minHeight: MIN_TAP },
  inlineState: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 8,
  },
  inlineTitle: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  aptBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  aptTitle: { fontSize: 15, fontWeight: '700', color: colors.foreground, flexShrink: 1 },
  aptTime: { fontSize: 13.5, fontWeight: '600', color: colors.foreground },
  aptSub: { fontSize: 12.5, color: colors.mutedForeground, lineHeight: 18 },
  aptNotes: { fontSize: 13, color: colors.foreground, lineHeight: 18.5, marginTop: 2 },
})

