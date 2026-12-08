import { Activity, Database, RefreshCw, Shield, Users } from 'lucide-react-native'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useAdminReports,
  useAdminUsers,
  useAuditLogs,
  useSystemSettings,
  useToggleUserStatus,
  useTriggerUniversitySync,
} from '@/api/adminApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

export default function SuperAdminDashboardScreen() {
  const { user } = useAuth()
  const reportsQuery = useAdminReports()
  const usersQuery = useAdminUsers()
  const settingsQuery = useSystemSettings()
  const logsQuery = useAuditLogs()
  const toggleStatus = useToggleUserStatus()
  const syncMutation = useTriggerUniversitySync()

  return (
    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader
            eyebrow="System Governance"
            title="Super Admin Console"
            description="Platform analytics, RBAC account control, university API sync health, and audit logs."
            showBack
          />

          {reportsQuery.isLoading ? (
            <LoadingState label="Loading platform telemetry..." />
          ) : reportsQuery.data ? (
            <View style={styles.statsGrid}>
              <StatCard label="Enquiries" value={reportsQuery.data.totalEnquiries} icon={Activity} />
              <StatCard label="Qualified" value={reportsQuery.data.qualifiedLeads} icon={Shield} />
              <StatCard label="Students" value={reportsQuery.data.registeredStudents} icon={Users} />
              <StatCard label="Universities" value={reportsQuery.data.totalUniversities} icon={Database} />
            </View>
          ) : null}

          {settingsQuery.data ? (
            <Card>
              <CardHeader>
                <CardTitle>University Sync Health</CardTitle>
              </CardHeader>
              <CardContent style={styles.list}>
                {settingsQuery.data.syncHealth.map((s) => (
                  <View key={s.provider} style={styles.rowBetween}>
                    <View>
                      <Text style={styles.itemTitle}>{s.provider}</Text>
                      <Text style={styles.itemSub}>
                        {s.recordsCount} records · {formatDateTime(s.lastSync)}
                      </Text>
                    </View>
                    <StatusBadge status={s.status} />
                  </View>
                ))}
                <Button
                  variant="accent"
                  loading={syncMutation.isPending}
                  onPress={async () => {
                    if (!user) return
                    await syncMutation.mutateAsync({ actorId: user.id, actorName: user.name })
                    Alert.alert('Sync Complete', 'University cache refreshed across providers.')
                  }}
                >
                  <RefreshCw size={15} color="#FFFFFF" />
                  <Text style={styles.btnText}>Trigger Manual Sync</Text>
                </Button>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Staff & Student Accounts</CardTitle>
            </CardHeader>
            <CardContent style={styles.list}>
              {(usersQuery.data ?? []).map((acc) => (
                <View key={acc.id} style={styles.box}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.itemTitle}>{acc.name}</Text>
                    <StatusBadge status={acc.status} />
                  </View>
                  <Text style={styles.itemSub}>
                    {acc.email} · {acc.role}
                  </Text>
                  {acc.id !== user?.id ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onPress={() => {
                        if (!user) return
                        toggleStatus.mutate({
                          userId: acc.id,
                          actorId: user.id,
                          actorName: user.name,
                        })
                      }}
                    >
                      {acc.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </Button>
                  ) : null}
                </View>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Audit Logs</CardTitle>
            </CardHeader>
            <CardContent style={styles.list}>
              {(logsQuery.data ?? []).slice(0, 8).map((log) => (
                <View key={log.id} style={styles.box}>
                  <View style={styles.rowBetween}>
                    <Badge variant="outline">{log.action}</Badge>
                    <Text style={styles.itemSub}>{formatDateTime(log.createdAt)}</Text>
                  </View>
                  <Text style={styles.itemSub}>
                    {log.actorName} ({log.actorRole}) → {log.entityType} {log.entityId}
                  </Text>
                </View>
              ))}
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
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  list: { gap: 10 },
  box: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground },
  itemSub: { fontSize: 12, color: colors.mutedForeground },
  btnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' },
})
