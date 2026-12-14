import { useState } from 'react'
import {
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react-native'
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { extract_message } from '@/api/client'
import {
  useApplicationAdmins,
  useCrmAppointments,
  useCrmAvailability,
  useDeleteDateAvailability,
  useUpdateCrmAppointment,
  useUpdateWeeklyAvailability,
  useUpsertDateAvailability,
} from '@/api/crmApi'
import type {
  Appointment,
  AppointmentStatus,
  WeeklyAvailabilityDay,
} from '@/api/types'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { SelectModal } from '@/components/ui/SelectModal'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const APPOINTMENT_STATUS_FILTERS: { label: string; value: string }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Confirmed', value: 'CONFIRMED' },
  { label: 'Rescheduled', value: 'RESCHEDULED' },
  { label: 'Cancelled', value: 'CANCELLED' },
]

const APPOINTMENT_STATUS_OPTIONS: { label: string; value: AppointmentStatus }[] = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Confirmed', value: 'CONFIRMED' },
  { label: 'Rescheduled (Propose New Time)', value: 'RESCHEDULED' },
  { label: 'Cancelled', value: 'CANCELLED' },
]

const DAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

function parseSlotsInput(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

function toIsoDateInput(iso: string): string {
  if (!iso) return ''
  return iso
}

function addDaysToIso(iso: string, days: number): string {
  const base = new Date(iso)
  const d = Number.isNaN(base.getTime()) ? new Date() : base
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString()
}

export default function CrmAppointmentsScreen() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<'appointments' | 'availability'>(
    'appointments',
  )

  // Appointments state
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [page, setPage] = useState(1)
  const [editingAppointment, setEditingAppointment] =
    useState<Appointment | null>(null)
  const [editStatus, setEditStatus] = useState<AppointmentStatus>('PENDING')
  const [editScheduledAt, setEditScheduledAt] = useState('')
  const [editAdminId, setEditAdminId] = useState('')
  const [editLocationDetails, setEditLocationDetails] = useState('')
  const [editNotes, setEditNotes] = useState('')

  const appointmentsQuery = useCrmAppointments({
    page,
    limit: 20,
    search,
    status: statusFilter,
  })
  const adminsQuery = useApplicationAdmins()
  const updateAppointment = useUpdateCrmAppointment()

  // Availability state
  const availabilityQuery = useCrmAvailability()
  const updateWeekly = useUpdateWeeklyAvailability()
  const upsertDate = useUpsertDateAvailability()
  const deleteDate = useDeleteDateAvailability()

  const [weeklyEdits, setWeeklyEdits] = useState<
    Record<number, { isActive?: boolean; slotsText?: string }>
  >({})

  const [overrideDate, setOverrideDate] = useState('')
  const [overrideClosed, setOverrideClosed] = useState(false)
  const [overrideSlotsText, setOverrideSlotsText] = useState('09:00, 10:00, 14:00')
  const [overrideNote, setOverrideNote] = useState('')

  const baseWeekly: WeeklyAvailabilityDay[] = DAY_LABELS.map((dayName, idx) => {
    const found = availabilityQuery.data?.weeklySchedule.find(
      (d) => d.dayOfWeek === idx,
    )
    return (
      found ?? {
        dayOfWeek: idx,
        dayName,
        isActive: false,
        timeSlots: [],
      }
    )
  })

  const weeklyDraft = baseWeekly.map((day) => {
    const edit = weeklyEdits[day.dayOfWeek]
    const isActive = edit?.isActive ?? day.isActive
    const slotsText = edit?.slotsText ?? day.timeSlots.join(', ')
    return { ...day, isActive, slotsText }
  })

  const openEditor = (apt: Appointment) => {
    setEditingAppointment(apt)
    setEditStatus(apt.status)
    setEditScheduledAt(toIsoDateInput(apt.scheduledAt))
    setEditAdminId(apt.adminId ?? user?.id ?? '')
    setEditLocationDetails(apt.locationDetails ?? '')
    setEditNotes(apt.notes ?? '')
  }

  const handleSaveAppointment = async () => {
    if (!editingAppointment) return
    const trimmedScheduled = editScheduledAt.trim()
    if (trimmedScheduled) {
      const parsed = new Date(trimmedScheduled)
      if (Number.isNaN(parsed.getTime())) {
        Alert.alert(
          'Invalid Date/Time',
          'Enter a valid ISO timestamp (e.g. 2026-12-20T14:00:00Z).',
        )
        return
      }
    }

    try {
      await updateAppointment.mutateAsync({
        id: editingAppointment.id,
        status: editStatus,
        scheduledAt: trimmedScheduled || undefined,
        adminId: editAdminId || null,
        locationDetails: editLocationDetails,
        notes: editNotes,
      })
      setEditingAppointment(null)
      Alert.alert('Updated', 'Appointment updated successfully.')
    } catch (err) {
      Alert.alert(
        'Update Failed',
        extract_message(err, 'Unable to update appointment.'),
      )
    }
  }

  const handleSaveWeekly = async () => {
    const days = weeklyDraft.map((day) => ({
      dayOfWeek: day.dayOfWeek,
      isActive: day.isActive,
      timeSlots: day.isActive ? parseSlotsInput(day.slotsText) : [],
    }))
    try {
      await updateWeekly.mutateAsync(days)
      setWeeklyEdits({})
      Alert.alert(
        'Saved',
        'Weekly availability updated and student booking slots refreshed.',
      )
    } catch (err) {
      Alert.alert(
        'Save Failed',
        extract_message(err, 'Unable to save weekly availability.'),
      )
    }
  }

  const handleSaveOverride = async () => {
    const dateTrimmed = overrideDate.trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateTrimmed)) {
      Alert.alert('Invalid Date', 'Enter date in YYYY-MM-DD format.')
      return
    }
    const slots = overrideClosed ? [] : parseSlotsInput(overrideSlotsText)
    if (!overrideClosed && slots.length === 0) {
      Alert.alert(
        'Slots Required',
        'Enter at least one time slot (e.g. 09:00, 14:00) or mark the date as closed.',
      )
      return
    }

    try {
      await upsertDate.mutateAsync([
        {
          date: dateTrimmed,
          isClosed: overrideClosed,
          timeSlots: slots,
          note: overrideNote.trim() || undefined,
        },
      ])
      setOverrideDate('')
      setOverrideNote('')
      Alert.alert('Saved', `Date override for ${dateTrimmed} saved.`)
    } catch (err) {
      Alert.alert(
        'Save Failed',
        extract_message(err, 'Unable to save date override.'),
      )
    }
  }

  const handleDeleteOverride = async (date: string) => {
    try {
      await deleteDate.mutateAsync(date)
    } catch (err) {
      Alert.alert(
        'Delete Failed',
        extract_message(err, 'Unable to delete date override.'),
      )
    }
  }

  const adminOptions = [
    ...(user ? [{ label: `${user.name} (You)`, value: user.id }] : []),
    ...(adminsQuery.data ?? [])
      .filter((a) => a.id !== user?.id)
      .map((a) => ({ label: a.name, value: a.id })),
  ]

  const appointments = appointmentsQuery.data?.items ?? []
  const meta = appointmentsQuery.data?.meta

  return (
    <RoleGuard allowedRoles={['CUSTOMER_REP', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.container}>
          <ScreenHeader
            title="Appointments & Availability"
            description="Confirm or propose reschedules and manage advisor booking slots."
            showBack
          />

          <View style={styles.segmentRow}>
            <Pressable
              accessibilityRole="tab"
              accessibilityLabel="Appointments list"
              accessibilityState={{ selected: activeTab === 'appointments' }}
              onPress={() => setActiveTab('appointments')}
              style={({ pressed }) => [
                styles.segmentBtn,
                activeTab === 'appointments' && styles.segmentBtnActive,
                pressed && styles.pressed,
              ]}
            >
              <CalendarClock
                size={15}
                color={
                  activeTab === 'appointments'
                    ? colors.primaryForeground
                    : colors.foreground
                }
              />
              <Text
                maxFontSizeMultiplier={2}
                style={[
                  styles.segmentText,
                  activeTab === 'appointments' && styles.segmentTextActive,
                ]}
              >
                Appointments
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityLabel="Availability schedule"
              accessibilityState={{ selected: activeTab === 'availability' }}
              onPress={() => setActiveTab('availability')}
              style={({ pressed }) => [
                styles.segmentBtn,
                activeTab === 'availability' && styles.segmentBtnActive,
                pressed && styles.pressed,
              ]}
            >
              <Clock
                size={15}
                color={
                  activeTab === 'availability'
                    ? colors.primaryForeground
                    : colors.foreground
                }
              />
              <Text
                maxFontSizeMultiplier={2}
                style={[
                  styles.segmentText,
                  activeTab === 'availability' && styles.segmentTextActive,
                ]}
              >
                Availability
              </Text>
            </Pressable>
          </View>

          {activeTab === 'appointments' ? (
            <View style={styles.tabBody}>
              <View style={styles.searchBar}>
                <Search size={17} color={colors.mutedForeground} />
                <TextInput
                  value={search}
                  onChangeText={(text) => {
                    setSearch(text)
                    setPage(1)
                  }}
                  returnKeyType="search"
                  placeholder="Search student, advisor, type, or notes..."
                  placeholderTextColor={colors.mutedForeground}
                  accessibilityLabel="Search appointments"
                  maxFontSizeMultiplier={2}
                  style={styles.searchInput}
                />
                {search.length > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear appointment search"
                    onPress={() => {
                      setSearch('')
                      setPage(1)
                    }}
                    style={styles.clearBtn}
                  >
                    <X size={16} color={colors.mutedForeground} />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRail}
                style={styles.chipScroll}
              >
                {APPOINTMENT_STATUS_FILTERS.map((opt) => {
                  const active = statusFilter === opt.value
                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="button"
                      accessibilityLabel={`Filter appointments by ${opt.label}`}
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        setStatusFilter(opt.value)
                        setPage(1)
                      }}
                      style={({ pressed }) => [
                        styles.filterChip,
                        active && styles.filterChipActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        maxFontSizeMultiplier={2}
                        style={[
                          styles.filterChipText,
                          active && styles.filterChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </ScrollView>

              {appointmentsQuery.isLoading ? (
                <LoadingState label="Loading appointments..." />
              ) : appointmentsQuery.isError ? (
                <EmptyState
                  title="Unable to Load Appointments"
                  description={extract_message(
                    appointmentsQuery.error,
                    'Could not fetch rep appointments.',
                  )}
                  action={
                    <Button
                      size="sm"
                      variant="accent"
                      fullWidth
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading appointments"
                      onPress={() => appointmentsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : (
                <FlatList
                  data={appointments}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.list}
                  refreshControl={
                    <RefreshControl
                      refreshing={appointmentsQuery.isRefetching}
                      onRefresh={() => {
                        void appointmentsQuery.refetch()
                      }}
                      tintColor={colors.accent}
                    />
                  }
                  ListEmptyComponent={
                    <EmptyState
                      title="No Appointments Found"
                      description="No student consultations match the current filter."
                    />
                  }
                  ListFooterComponent={
                    meta && meta.totalPages > 1 ? (
                      <View style={styles.paginationRow}>
                        <Button
                          size="sm"
                          variant="outline"
                          style={styles.touchBtn}
                          disabled={page <= 1}
                          icon={<ChevronLeft size={16} color={colors.foreground} />}
                          accessibilityLabel="Previous appointments page"
                          onPress={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </Button>
                        <Text maxFontSizeMultiplier={2} style={styles.pageInfo}>
                          Page {meta.page} / {meta.totalPages}
                        </Text>
                        <Button
                          size="sm"
                          variant="outline"
                          style={styles.touchBtn}
                          disabled={page >= meta.totalPages}
                          icon={<ChevronRight size={16} color={colors.foreground} />}
                          accessibilityLabel="Next appointments page"
                          onPress={() =>
                            setPage((p) => Math.min(meta.totalPages, p + 1))
                          }
                        >
                          Next
                        </Button>
                      </View>
                    ) : undefined
                  }
                  renderItem={({ item }) => (
                    <Card>
                      <CardContent style={styles.aptCard}>
                        <View style={styles.aptTop}>
                          <View style={styles.aptTitleWrap}>
                            <Text maxFontSizeMultiplier={2} style={styles.aptStudent}>
                              {item.studentName || 'Student'}
                            </Text>
                            <Text maxFontSizeMultiplier={2} style={styles.aptType}>
                              {item.type}
                            </Text>
                          </View>
                          <StatusBadge status={item.status} />
                        </View>

                        <View style={styles.aptMetaList}>
                          <View style={styles.aptMetaRow}>
                            <Clock size={14} color={colors.mutedForeground} />
                            <Text maxFontSizeMultiplier={2} style={styles.aptMetaText}>
                              {formatDateTime(item.scheduledAt)}
                            </Text>
                          </View>
                          <View style={styles.aptMetaRow}>
                            <UserCheck size={14} color={colors.mutedForeground} />
                            <Text maxFontSizeMultiplier={2} style={styles.aptMetaText}>
                              Advisor: {item.adminName ?? 'Unassigned'}
                            </Text>
                          </View>
                          {item.locationType || item.locationDetails ? (
                            <View style={styles.aptMetaRow}>
                              <MapPin size={14} color={colors.mutedForeground} />
                              <Text maxFontSizeMultiplier={2} style={styles.aptMetaText}>
                                {[item.locationType, item.locationDetails]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        {item.notes ? (
                          <Text maxFontSizeMultiplier={2} style={styles.aptNotes}>
                            {item.notes}
                          </Text>
                        ) : null}

                        {item.rescheduleResponseNote ? (
                          <View style={styles.rescheduleNoteBox}>
                            <Text maxFontSizeMultiplier={2} style={styles.rescheduleNoteText}>
                              Student response: {item.rescheduleResponseNote}
                            </Text>
                          </View>
                        ) : null}

                        <Button
                          size="sm"
                          variant="outline"
                          fullWidth
                          style={styles.touchBtn}
                          accessibilityLabel={`Manage appointment for ${item.studentName}`}
                          onPress={() => openEditor(item)}
                        >
                          Update / Propose Reschedule
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                />
              )}
            </View>
          ) : (
            <KeyboardAwareScreen contentStyle={styles.availScroll}>
              {availabilityQuery.isLoading ? (
                <LoadingState label="Loading availability..." />
              ) : availabilityQuery.isError ? (
                <EmptyState
                  title="Unable to Load Availability"
                  description={extract_message(
                    availabilityQuery.error,
                    'Could not load weekly schedule and date overrides.',
                  )}
                  action={
                    <Button
                      size="sm"
                      variant="accent"
                      fullWidth
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading availability"
                      onPress={() => availabilityQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle>Weekly Schedule</CardTitle>
                      <CardDescription>
                        Toggle active days and enter comma-separated HH:mm slots (e.g. 09:00, 10:00, 14:00).
                      </CardDescription>
                    </CardHeader>
                    <CardContent style={styles.sectionGap}>
                      {weeklyDraft.map((day) => (
                        <View key={day.dayOfWeek} style={styles.dayRow}>
                          <View style={styles.dayHeader}>
                            <Text maxFontSizeMultiplier={2} style={styles.dayName}>
                              {day.dayName ?? DAY_LABELS[day.dayOfWeek]}
                            </Text>
                            <Switch
                              value={day.isActive}
                              onValueChange={(next) => {
                                setWeeklyEdits((prev) => ({
                                  ...prev,
                                  [day.dayOfWeek]: {
                                    ...prev[day.dayOfWeek],
                                    isActive: next,
                                  },
                                }))
                              }}
                              accessibilityLabel={`Toggle ${day.dayName ?? DAY_LABELS[day.dayOfWeek]} availability`}
                              trackColor={{
                                false: colors.muted,
                                true: colors.secondary,
                              }}
                              thumbColor={
                                day.isActive ? colors.accent : colors.mutedForeground
                              }
                            />
                          </View>
                          {day.isActive ? (
                            <TextInput
                              value={day.slotsText}
                              onChangeText={(text) =>
                                setWeeklyEdits((prev) => ({
                                  ...prev,
                                  [day.dayOfWeek]: {
                                    ...prev[day.dayOfWeek],
                                    slotsText: text,
                                  },
                                }))
                              }
                              placeholder="09:00, 10:00, 11:00, 14:00"
                              placeholderTextColor={colors.mutedForeground}
                              accessibilityLabel={`Time slots for ${day.dayName ?? DAY_LABELS[day.dayOfWeek]}`}
                              maxFontSizeMultiplier={2}
                              style={styles.slotInput}
                            />
                          ) : (
                            <Text maxFontSizeMultiplier={2} style={styles.closedText}>
                              Unavailable
                            </Text>
                          )}
                        </View>
                      ))}

                      <Button
                        size="sm"
                        variant="accent"
                        fullWidth
                        style={styles.touchBtn}
                        icon={<Check size={15} color={colors.accentForeground} />}
                        loading={updateWeekly.isPending}
                        accessibilityLabel="Save weekly availability schedule"
                        onPress={handleSaveWeekly}
                      >
                        Save Weekly Schedule
                      </Button>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Date Overrides</CardTitle>
                      <CardDescription>
                        Close specific dates or set custom slots for holidays and special hours.
                      </CardDescription>
                    </CardHeader>
                    <CardContent style={styles.sectionGap}>
                      <FormField label="Date (YYYY-MM-DD)" required>
                        <TextInput
                          value={overrideDate}
                          onChangeText={setOverrideDate}
                          placeholder="2026-12-24"
                          placeholderTextColor={colors.mutedForeground}
                          accessibilityLabel="Override date in YYYY-MM-DD format"
                          maxFontSizeMultiplier={2}
                          style={styles.slotInput}
                        />
                      </FormField>

                      <View style={styles.dayHeader}>
                        <Text maxFontSizeMultiplier={2} style={styles.dayName}>
                          Mark Date as Closed
                        </Text>
                        <Switch
                          value={overrideClosed}
                          onValueChange={setOverrideClosed}
                          accessibilityLabel="Mark override date as closed"
                        />
                      </View>

                      {!overrideClosed ? (
                        <FormField label="Custom Time Slots (comma-separated)">
                          <TextInput
                            value={overrideSlotsText}
                            onChangeText={setOverrideSlotsText}
                            placeholder="09:00, 10:00, 14:00"
                            placeholderTextColor={colors.mutedForeground}
                            accessibilityLabel="Custom time slots for override date"
                            maxFontSizeMultiplier={2}
                            style={styles.slotInput}
                          />
                        </FormField>
                      ) : null}

                      <FormField label="Note (optional)">
                        <TextInput
                          value={overrideNote}
                          onChangeText={setOverrideNote}
                          placeholder="Holiday hours, team training..."
                          placeholderTextColor={colors.mutedForeground}
                          accessibilityLabel="Optional note for date override"
                          maxFontSizeMultiplier={2}
                          style={styles.slotInput}
                        />
                      </FormField>

                      <Button
                        size="sm"
                        variant="primary"
                        fullWidth
                        style={styles.touchBtn}
                        icon={
                          <CalendarPlus
                            size={15}
                            color={colors.primaryForeground}
                          />
                        }
                        loading={upsertDate.isPending}
                        accessibilityLabel="Save date availability override"
                        onPress={handleSaveOverride}
                      >
                        Save Date Override
                      </Button>

                      {(availabilityQuery.data?.dateOverrides ?? []).length > 0 ? (
                        <View style={styles.overridesList}>
                          {availabilityQuery.data?.dateOverrides.map((ovr) => (
                            <View key={ovr.date} style={styles.overrideRow}>
                              <View style={styles.overrideInfo}>
                                <View style={styles.overrideTop}>
                                  <Text
                                    maxFontSizeMultiplier={2}
                                    style={styles.overrideDate}
                                  >
                                    {ovr.date}
                                  </Text>
                                  <Badge
                                    variant={
                                      ovr.isClosed ? 'destructive' : 'secondary'
                                    }
                                  >
                                    {ovr.isClosed ? 'Closed' : 'Custom Slots'}
                                  </Badge>
                                </View>
                                {!ovr.isClosed && ovr.timeSlots.length > 0 ? (
                                  <Text
                                    maxFontSizeMultiplier={2}
                                    style={styles.overrideMeta}
                                  >
                                    {ovr.timeSlots.join(', ')}
                                  </Text>
                                ) : null}
                                {ovr.note ? (
                                  <Text
                                    maxFontSizeMultiplier={2}
                                    style={styles.overrideMeta}
                                  >
                                    {ovr.note}
                                  </Text>
                                ) : null}
                              </View>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Delete override for ${ovr.date}`}
                                onPress={() => handleDeleteOverride(ovr.date)}
                                style={({ pressed }) => [
                                  styles.deleteBtn,
                                  pressed && styles.pressed,
                                ]}
                              >
                                <Trash2 size={16} color={colors.destructive} />
                              </Pressable>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </CardContent>
                  </Card>
                </>
              )}
            </KeyboardAwareScreen>
          )}
        </View>

        <Modal
          visible={Boolean(editingAppointment)}
          animationType="slide"
          transparent
          onRequestClose={() => setEditingAppointment(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text maxFontSizeMultiplier={2} style={styles.modalTitle}>
                  Update Appointment
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close appointment editor"
                  onPress={() => setEditingAppointment(null)}
                  style={styles.clearBtn}
                >
                  <X size={18} color={colors.foreground} />
                </Pressable>
              </View>

              <ScrollView contentContainerStyle={styles.modalBody}>
                <FormField label="Status">
                  <SelectModal
                    title="Appointment Status"
                    value={editStatus}
                    options={APPOINTMENT_STATUS_OPTIONS}
                    onValueChange={(val) =>
                      setEditStatus(val as AppointmentStatus)
                    }
                  />
                </FormField>

                <FormField label="Scheduled Time (ISO)">
                  <TextInput
                    value={editScheduledAt}
                    onChangeText={setEditScheduledAt}
                    placeholder="2026-12-20T14:00:00Z"
                    placeholderTextColor={colors.mutedForeground}
                    accessibilityLabel="Appointment scheduled time in ISO format"
                    maxFontSizeMultiplier={2}
                    style={styles.slotInput}
                  />
                </FormField>

                <View style={styles.quickShiftRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Shift appointment plus 1 day"
                    onPress={() => {
                      setEditScheduledAt(addDaysToIso(editScheduledAt, 1))
                      setEditStatus('RESCHEDULED')
                    }}
                    style={styles.shiftChip}
                  >
                    <Text maxFontSizeMultiplier={2} style={styles.shiftChipText}>
                      +1 Day (Reschedule)
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Shift appointment plus 2 days"
                    onPress={() => {
                      setEditScheduledAt(addDaysToIso(editScheduledAt, 2))
                      setEditStatus('RESCHEDULED')
                    }}
                    style={styles.shiftChip}
                  >
                    <Text maxFontSizeMultiplier={2} style={styles.shiftChipText}>
                      +2 Days (Reschedule)
                    </Text>
                  </Pressable>
                </View>

                {adminOptions.length > 0 ? (
                  <FormField label="Assigned Advisor">
                    <SelectModal
                      title="Assign Advisor"
                      value={editAdminId}
                      options={adminOptions}
                      onValueChange={setEditAdminId}
                    />
                  </FormField>
                ) : null}

                <FormField label="Location / Meeting Link">
                  <TextInput
                    value={editLocationDetails}
                    onChangeText={setEditLocationDetails}
                    placeholder="Google Meet URL or office address"
                    placeholderTextColor={colors.mutedForeground}
                    accessibilityLabel="Appointment location or meeting link"
                    maxFontSizeMultiplier={2}
                    style={styles.slotInput}
                  />
                </FormField>

                <FormField label="Notes">
                  <TextInput
                    value={editNotes}
                    onChangeText={setEditNotes}
                    multiline
                    numberOfLines={3}
                    placeholder="Agenda, reschedule reason, or instructions..."
                    placeholderTextColor={colors.mutedForeground}
                    accessibilityLabel="Appointment notes"
                    maxFontSizeMultiplier={2}
                    style={[styles.slotInput, styles.notesInput]}
                  />
                </FormField>

                <Button
                  size="sm"
                  variant="accent"
                  fullWidth
                  style={styles.touchBtn}
                  loading={updateAppointment.isPending}
                  accessibilityLabel="Save appointment changes"
                  onPress={handleSaveAppointment}
                >
                  Save Changes
                </Button>
              </ScrollView>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  segmentBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  segmentTextActive: {
    color: colors.primaryForeground,
    fontWeight: '700',
  },
  tabBody: {
    flex: 1,
    gap: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: MIN_TAP,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.lg,
    paddingLeft: 12,
    paddingRight: 4,
  },
  searchInput: {
    flex: 1,
    minHeight: MIN_TAP,
    fontSize: 14,
    color: colors.foreground,
    paddingVertical: 8,
  },
  clearBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipScroll: {
    flexGrow: 0,
  },
  chipRail: {
    gap: 8,
    paddingRight: 8,
  },
  filterChip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  filterChipTextActive: {
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  list: {
    gap: 10,
    paddingBottom: 32,
  },
  aptCard: {
    paddingTop: 14,
    paddingBottom: 14,
    gap: 10,
  },
  aptTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  aptTitleWrap: {
    flex: 1,
    gap: 2,
  },
  aptStudent: {
    fontSize: 15.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  aptType: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  aptMetaList: {
    gap: 4,
  },
  aptMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aptMetaText: {
    flex: 1,
    fontSize: 12.5,
    color: colors.foreground,
  },
  aptNotes: {
    fontSize: 13,
    lineHeight: 18.5,
    color: colors.mutedForeground,
  },
  rescheduleNoteBox: {
    borderWidth: 1,
    borderColor: colors.infoBorder,
    backgroundColor: colors.infoBg,
    borderRadius: radii.md,
    padding: 8,
  },
  rescheduleNoteText: {
    fontSize: 12,
    color: colors.info,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 6,
  },
  pageInfo: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  availScroll: {
    gap: 14,
    paddingBottom: 40,
  },
  sectionGap: {
    gap: 12,
  },
  dayRow: {
    gap: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TAP,
  },
  dayName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.foreground,
  },
  closedText: {
    fontSize: 12.5,
    color: colors.mutedForeground,
  },
  slotInput: {
    minHeight: MIN_TAP,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.foreground,
  },
  notesInput: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  overridesList: {
    gap: 8,
    paddingTop: 4,
  },
  overrideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  overrideInfo: {
    flex: 1,
    gap: 4,
  },
  overrideTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  overrideDate: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  overrideMeta: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  deleteBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 20, 25, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    maxHeight: '85%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.foreground,
  },
  modalBody: {
    padding: 20,
    gap: 12,
  },
  quickShiftRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  shiftChip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.secondary,
    justifyContent: 'center',
  },
  shiftChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.secondaryForeground,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  pressed: {
    opacity: 0.85,
  },
})
