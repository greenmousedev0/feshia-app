import { useRouter } from 'expo-router'
import { Bell, Calendar, ChevronRight, FileText, MessageSquare } from 'lucide-react-native'
import { Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { extract_message } from '@/api/client'
import { useStudentDashboard } from '@/api/studentApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function StudentDashboardScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const { data, error, isLoading, isError, isRefetching, refetch } = useStudentDashboard(
    user?.id ?? '',
  )

  const unreadCount =
    data?.summary?.unreadNotifications ??
    (data?.notifications ?? []).filter((n) => !n.isRead).length
  const totalEnquiriesCount = data?.summary?.totalEnquiries ?? data?.enquiries.length ?? 0
  const activeAppointmentsCount =
    data?.summary?.upcomingAppointments ??
    (data?.appointments ?? []).filter((a) => a.status !== 'CANCELLED').length
  const submittedBlogsCount = data?.summary?.submittedBlogs ?? data?.blogs.length ?? 0

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch()
              }}
              tintColor={colors.accent}
            />
          }
        >
          <ScreenHeader
            title={`Welcome, ${user?.name?.split(' ')[0] ?? 'Student'}`}
            description="Track linked enquiries, consultation slots, and submitted student stories."
            showBack
            rightAction={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  unreadCount > 0
                    ? `Open notifications, ${unreadCount} unread`
                    : 'Open notifications'
                }
                style={({ pressed }) => [styles.notifBtn, pressed && styles.pressed]}
                onPress={() => router.push('/workspace/notifications')}
                hitSlop={4}
              >
                <Bell size={18} color={colors.foreground} />
                {unreadCount > 0 ? (
                  <View style={styles.notifCountBadge}>
                    <Text maxFontSizeMultiplier={2} style={styles.notifCountText}>
                      {unreadCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            }
          />

          {isLoading ? (
            <LoadingState label="Loading your student workspace..." />
          ) : isError || !data ? (
            <EmptyState
              title="Unable to Load Workspace"
              description={extract_message(
                error,
                'We could not retrieve your enquiries and appointments. Check your connection and try again.',
              )}
              action={
                <Button
                  variant="accent"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading student workspace"
                  onPress={() => refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : (
            <>
              <View style={styles.summaryGrid}>
                <SummaryTile
                  label="Linked Enquiries"
                  value={totalEnquiriesCount}
                  icon={MessageSquare}
                  accessibilityLabel={`${totalEnquiriesCount} linked enquiries${data.enquiries[0] ? ', open latest enquiry' : ''}`}
                  onPress={
                    data.enquiries[0]
                      ? () => router.push(`/workspace/student/enquiries/${data.enquiries[0].id}`)
                      : undefined
                  }
                />
                <SummaryTile
                  label="Active Slots"
                  value={activeAppointmentsCount}
                  icon={Calendar}
                  accessibilityLabel={`${activeAppointmentsCount} active appointments, manage appointments`}
                  onPress={() => router.push('/workspace/student/appointments')}
                />
                <SummaryTile
                  label="Submitted Blogs"
                  value={submittedBlogsCount}
                  icon={FileText}
                  accessibilityLabel={`${submittedBlogsCount} submitted blogs, open student stories`}
                  onPress={() => router.push('/workspace/student/blogs')}
                />
                <SummaryTile
                  label="Unread Alerts"
                  value={unreadCount}
                  icon={Bell}
                  accessibilityLabel={`${unreadCount} unread notifications, open notifications`}
                  onPress={() => router.push('/workspace/notifications')}
                />
              </View>

              <View style={styles.quickActions}>
                <Button
                  variant="accent"
                  style={[styles.flexBtn, styles.touchBtn]}
                  accessibilityLabel="Book a consultation slot"
                  onPress={() => router.push('/workspace/student/appointments')}
                >
                  Book Slot
                </Button>
                <Button
                  variant="outline"
                  style={[styles.flexBtn, styles.touchBtn]}
                  accessibilityLabel="Write a student blog story"
                  onPress={() => router.push('/workspace/student/blogs')}
                >
                  Write Blog
                </Button>
                <Button
                  variant="outline"
                  style={[styles.flexBtn, styles.touchBtn]}
                  accessibilityLabel="View and pay application fees"
                  onPress={() => router.push('/workspace/student/payments')}
                >
                  Payments
                </Button>
              </View>

              <Card>
                <CardHeader>
                  <View style={styles.sectionHeaderRow}>
                    <CardTitle>Your Linked Enquiries</CardTitle>
                    <Text maxFontSizeMultiplier={2} style={styles.sectionCount}>
                      {totalEnquiriesCount} total
                    </Text>
                  </View>
                </CardHeader>
                <CardContent style={styles.list}>
                  {data.enquiries.length === 0 ? (
                    <View style={styles.inlineEmpty}>
                      <Text maxFontSizeMultiplier={2} style={styles.emptyInlineTitle}>
                        No linked enquiries yet
                      </Text>
                      <Text maxFontSizeMultiplier={2} style={styles.emptyInlineDesc}>
                        Enquiries submitted using your invitation email will appear here for tracking.
                      </Text>
                    </View>
                  ) : (
                    data.enquiries.map((enq) => (
                      <View key={enq.id} style={styles.itemBox}>
                        <View style={styles.itemTop}>
                          <Text maxFontSizeMultiplier={2} style={styles.ref}>
                            {enq.referenceNumber}
                          </Text>
                          <StatusBadge status={enq.studentFacingStatus} />
                        </View>
                        <Text maxFontSizeMultiplier={2} style={styles.itemTitle}>
                          {enq.universityName ?? enq.destinationCountry}
                        </Text>
                        <Text maxFontSizeMultiplier={2} style={styles.itemSub}>
                          {enq.programmeInterest}
                        </Text>
                        <Text maxFontSizeMultiplier={2} style={styles.itemMeta}>
                          Advisor: {enq.assignedRepName ?? 'Pending assignment'}
                          {enq.intake ? ` · ${enq.intake}` : ''}
                        </Text>
                        <Button
                          size="sm"
                          variant="outline"
                          fullWidth
                          style={styles.touchBtn}
                          accessibilityLabel={`View status and follow up for ${enq.referenceNumber}`}
                          onPress={() => router.push(`/workspace/student/enquiries/${enq.id}`)}
                        >
                          View Status & Follow Up
                        </Button>
                      </View>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <View style={styles.sectionHeaderRow}>
                    <CardTitle>Upcoming Appointments</CardTitle>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Manage all appointments"
                      style={({ pressed }) => [styles.inlineLink, pressed && styles.pressed]}
                      onPress={() => router.push('/workspace/student/appointments')}
                      hitSlop={4}
                    >
                      <Text maxFontSizeMultiplier={2} style={styles.inlineLinkText}>
                        Manage
                      </Text>
                      <ChevronRight size={14} color={colors.accent} />
                    </Pressable>
                  </View>
                </CardHeader>
                <CardContent style={styles.list}>
                  {data.appointments.length === 0 ? (
                    <View style={styles.inlineEmpty}>
                      <Text maxFontSizeMultiplier={2} style={styles.emptyInlineTitle}>
                        No appointments booked
                      </Text>
                      <Text maxFontSizeMultiplier={2} style={styles.emptyInlineDesc}>
                        Schedule a consultation slot for document review, visa prep, or university selection.
                      </Text>
                      <Button
                        size="sm"
                        variant="outline"
                        style={styles.touchBtn}
                        accessibilityLabel="Book your first consultation"
                        onPress={() => router.push('/workspace/student/appointments')}
                      >
                        Book Consultation
                      </Button>
                    </View>
                  ) : (
                    data.appointments.map((apt) => (
                      <View key={apt.id} style={styles.itemBox}>
                        <View style={styles.itemTop}>
                          <Text maxFontSizeMultiplier={2} style={styles.itemTitle}>
                            {apt.type}
                          </Text>
                          <StatusBadge status={apt.status} />
                        </View>
                        <Text maxFontSizeMultiplier={2} style={styles.itemSub}>
                          {formatDateTime(apt.scheduledAt)}
                        </Text>
                        <Text maxFontSizeMultiplier={2} style={styles.itemMeta}>
                          Advisor: {apt.adminName ?? 'Pending assignment'}
                        </Text>
                      </View>
                    ))
                  )}
                </CardContent>
              </Card>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open account profile settings"
                style={({ pressed }) => [styles.profileStrip, pressed && styles.pressed]}
                onPress={() => router.push('/workspace/profile')}
              >
                <View style={styles.profileStripText}>
                  <Text maxFontSizeMultiplier={2} style={styles.profileStripTitle}>
                    Account & Study Profile
                  </Text>
                  <Text maxFontSizeMultiplier={2} style={styles.profileStripSub}>
                    Update your phone, education level, and study interests
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.mutedForeground} />
              </Pressable>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

function SummaryTile({
  label,
  value,
  icon: Icon,
  onPress,
  accessibilityLabel,
}: {
  label: string
  value: number
  icon: typeof MessageSquare
  onPress?: () => void
  accessibilityLabel: string
}) {
  const inner = (
    <>
      <View style={styles.tileIconWrap}>
        <Icon size={16} color={colors.accent} />
      </View>
      <View style={styles.tileBody}>
        <Text maxFontSizeMultiplier={2} style={styles.tileValue}>
          {value}
        </Text>
        <Text maxFontSizeMultiplier={2} style={styles.tileLabel} numberOfLines={2}>
          {label}
        </Text>
      </View>
    </>
  )

  if (!onPress) {
    return (
      <View style={styles.summaryTile} accessibilityLabel={accessibilityLabel}>
        {inner}
      </View>
    )
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.summaryTile, pressed && styles.pressed]}
      onPress={onPress}
    >
      {inner}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingBottom: 36, gap: 16 },
  notifBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    borderRadius: radii.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  notifCountBadge: {
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  notifCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  summaryTile: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 140,
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  tileIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileBody: {
    flex: 1,
    gap: 1,
  },
  tileValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.foreground,
    lineHeight: 22,
  },
  tileLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedForeground,
    lineHeight: 16,
  },
  quickActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  flexBtn: { flex: 1, minWidth: 135 },
  touchBtn: { minHeight: MIN_TAP },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionCount: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  inlineLink: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TAP,
    paddingHorizontal: 4,
    gap: 2,
  },
  inlineLinkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.accent,
  },
  list: { gap: 10 },
  itemBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 6,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  ref: { fontSize: 12, fontWeight: '700', color: colors.mutedForeground },
  itemTitle: { fontSize: 15, fontWeight: '700', color: colors.foreground, flexShrink: 1 },
  itemSub: { fontSize: 13.5, color: colors.foreground, lineHeight: 19 },
  itemMeta: { fontSize: 12.5, color: colors.mutedForeground, lineHeight: 17 },
  inlineEmpty: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 16,
    gap: 8,
  },
  emptyInlineTitle: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  emptyInlineDesc: { fontSize: 13, lineHeight: 18.5, color: colors.mutedForeground },
  profileStrip: {
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  profileStripText: { flex: 1, gap: 2 },
  profileStripTitle: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  profileStripSub: { fontSize: 12.5, color: colors.mutedForeground, lineHeight: 17 },
  pressed: { opacity: 0.85 },
})

