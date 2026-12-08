import { useRouter } from 'expo-router'
import { Bell, Calendar, FileText, MessageSquare } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useStudentDashboard } from '@/api/studentApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

export default function StudentDashboardScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const { data, isLoading } = useStudentDashboard(user?.id ?? '')

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader
            eyebrow="Student Portal"
            title={`Welcome, ${user?.name?.split(' ')[0] ?? 'Student'}`}
            description="Track linked enquiries, consultation slots, and submitted student stories."
            showBack
          />

          {isLoading || !data ? (
            <LoadingState label="Loading your student dashboard..." />
          ) : (
            <>
              <View style={styles.statsGrid}>
                <StatCard label="Linked Enquiries" value={data.enquiries.length} icon={MessageSquare} />
                <StatCard
                  label="Appointments"
                  value={data.appointments.filter((a) => a.status !== 'CANCELLED').length}
                  icon={Calendar}
                />
                <StatCard label="Submitted Blogs" value={data.blogs.length} icon={FileText} />
                <StatCard label="Notifications" value={data.notifications.length} icon={Bell} />
              </View>

              <View style={styles.quickActions}>
                <Button
                  variant="accent"
                  style={styles.flexBtn}
                  onPress={() => router.push('/workspace/student/appointments')}
                >
                  Book Slot
                </Button>
                <Button
                  variant="outline"
                  style={styles.flexBtn}
                  onPress={() => router.push('/workspace/student/blogs')}
                >
                  Write Blog
                </Button>
              </View>

              <Card>
                <CardHeader>
                  <CardTitle>Your Linked Enquiries</CardTitle>
                </CardHeader>
                <CardContent style={styles.list}>
                  {data.enquiries.map((enq) => (
                    <View key={enq.id} style={styles.itemBox}>
                      <View style={styles.itemTop}>
                        <Text style={styles.ref}>{enq.referenceNumber}</Text>
                        <StatusBadge status={enq.studentFacingStatus} />
                      </View>
                      <Text style={styles.itemTitle}>
                        {enq.universityName ?? enq.destinationCountry}
                      </Text>
                      <Text style={styles.itemSub}>{enq.programmeInterest}</Text>
                      <Button
                        size="sm"
                        variant="outline"
                        fullWidth
                        onPress={() => router.push(`/workspace/student/enquiries/${enq.id}`)}
                      >
                        View Status & Follow Up
                      </Button>
                    </View>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Upcoming Appointments</CardTitle>
                </CardHeader>
                <CardContent style={styles.list}>
                  {data.appointments.map((apt) => (
                    <View key={apt.id} style={styles.itemBox}>
                      <View style={styles.itemTop}>
                        <Text style={styles.itemTitle}>{apt.type}</Text>
                        <StatusBadge status={apt.status} />
                      </View>
                      <Text style={styles.itemSub}>{formatDateTime(apt.scheduledAt)}</Text>
                      <Text style={styles.itemSub}>
                        Advisor: {apt.adminName ?? 'Pending assignment'}
                      </Text>
                    </View>
                  ))}
                </CardContent>
              </Card>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingBottom: 40, gap: 18 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quickActions: { flexDirection: 'row', gap: 12 },
  flexBtn: { flex: 1 },
  list: { gap: 12 },
  itemBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  ref: { fontSize: 12, fontWeight: '700', color: colors.mutedForeground },
  itemTitle: { fontSize: 15, fontWeight: '700', color: colors.foreground },
  itemSub: { fontSize: 13, color: colors.mutedForeground },
})
