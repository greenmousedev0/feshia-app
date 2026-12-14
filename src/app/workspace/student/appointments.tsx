import { useState } from 'react'
import { Alert, Platform, StyleSheet, Text, TextInput, View } from 'react-native'
import { extract_message } from '@/api/client'
import {
  getDefaultAppointmentSlotDate,
  useAppointmentSlots,
  useBookAppointment,
  useCancelAppointment,
  useRespondToReschedule,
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
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getDefaultAppointmentSlotDate(),
  )
  const [rescheduleReasons, setRescheduleReasons] = useState<
    Record<string, string>
  >({})

  const slotsQuery = useAppointmentSlots(selectedDate)
  const listQuery = useStudentAppointments(user?.id ?? '')
  const bookMutation = useBookAppointment(user?.id ?? '', user?.name ?? 'Student')
  const cancelMutation = useCancelAppointment(user?.id ?? '')
  const rescheduleMutation = useRespondToReschedule(user?.id ?? '')

  const handleBook = async (values: AppointmentFormValues) => {
    try {
      await bookMutation.mutateAsync({
        scheduledAt: values.scheduledAt,
        type: values.type,
        locationType: values.locationType,
        notes: values.notes ?? '',
      })
      Alert.alert('Booked', 'Your consultation request has been submitted.')
    } catch (err) {
      Alert.alert(
        'Booking Failed',
        extract_message(err, 'Unable to book slot'),
      )
      throw err
    }
  }

  const handleCancel = async (appointmentId: string) => {
    try {
      await cancelMutation.mutateAsync(appointmentId)
    } catch (err) {
      Alert.alert(
        'Cancellation Failed',
        extract_message(err, 'Unable to cancel appointment'),
      )
    }
  }

  const handleRescheduleResponse = async (
    appointmentId: string,
    decision: 'ACCEPT' | 'REJECT',
  ) => {
    try {
      await rescheduleMutation.mutateAsync({
        appointmentId,
        decision,
        reason: rescheduleReasons[appointmentId],
      })
      setRescheduleReasons((prev) => {
        const next = { ...prev }
        delete next[appointmentId]
        return next
      })
      Alert.alert(
        decision === 'ACCEPT' ? 'Reschedule Accepted' : 'Reschedule Declined',
        decision === 'ACCEPT'
          ? 'Your appointment time has been confirmed.'
          : 'You have declined the proposed reschedule.',
      )
    } catch (err) {
      Alert.alert(
        'Response Failed',
        extract_message(err, 'Unable to submit reschedule response'),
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
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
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
                  {extract_message(
                    listQuery.error,
                    'Please check your connection and try again.',
                  )}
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
                  Select a consultation type, date, and available time slot above to book your session.
                </Text>
              </View>
            ) : (
              appointments.map((apt) => {
                const formattedTime = formatDateTime(apt.scheduledAt)
                const isCancellingThis =
                  cancelMutation.isPending && cancelMutation.variables === apt.id
                const isRespondingThis =
                  rescheduleMutation.isPending &&
                  rescheduleMutation.variables?.appointmentId === apt.id
                const isAccepting =
                  isRespondingThis &&
                  rescheduleMutation.variables?.decision === 'ACCEPT'
                const isRejecting =
                  isRespondingThis &&
                  rescheduleMutation.variables?.decision === 'REJECT'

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
                      {apt.locationType ? ` · ${apt.locationType}` : ''}
                    </Text>
                    {apt.locationDetails ? (
                      <Text maxFontSizeMultiplier={2} style={styles.aptSub}>
                        Location: {apt.locationDetails}
                      </Text>
                    ) : null}
                    {apt.notes ? (
                      <Text maxFontSizeMultiplier={2} style={styles.aptNotes}>
                        {apt.notes}
                      </Text>
                    ) : null}

                    {apt.status === 'RESCHEDULED' ? (
                      <View style={styles.rescheduleBox}>
                        <Text maxFontSizeMultiplier={2} style={styles.rescheduleTitle}>
                          Advisor proposed a new time
                        </Text>
                        <TextInput
                          value={rescheduleReasons[apt.id] ?? ''}
                          onChangeText={(text) =>
                            setRescheduleReasons((prev) => ({
                              ...prev,
                              [apt.id]: text,
                            }))
                          }
                          placeholder="Optional note or reason..."
                          placeholderTextColor={colors.mutedForeground}
                          accessibilityLabel={`Optional reschedule note for ${apt.type}`}
                          style={styles.reasonInput}
                        />
                        <View style={styles.rescheduleActions}>
                          <Button
                            size="sm"
                            variant="accent"
                            style={[styles.flexBtn, styles.touchBtn]}
                            loading={isAccepting}
                            disabled={isRespondingThis || isCancellingThis}
                            accessibilityLabel={`Accept rescheduled ${apt.type} on ${formattedTime}`}
                            onPress={() =>
                              handleRescheduleResponse(apt.id, 'ACCEPT')
                            }
                          >
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            style={[styles.flexBtn, styles.touchBtn]}
                            loading={isRejecting}
                            disabled={isRespondingThis || isCancellingThis}
                            accessibilityLabel={`Reject rescheduled ${apt.type} on ${formattedTime}`}
                            onPress={() =>
                              handleRescheduleResponse(apt.id, 'REJECT')
                            }
                          >
                            Decline
                          </Button>
                        </View>
                      </View>
                    ) : null}

                    {apt.status !== 'CANCELLED' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        style={styles.touchBtn}
                        loading={isCancellingThis}
                        disabled={isRespondingThis}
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
  flexBtn: { flex: 1, minWidth: 110 },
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
  rescheduleBox: {
    marginTop: 6,
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.warningBg,
    gap: 8,
  },
  rescheduleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.warning,
  },
  reasonInput: {
    minHeight: MIN_TAP,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13.5,
    color: colors.foreground,
  },
  rescheduleActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
})

