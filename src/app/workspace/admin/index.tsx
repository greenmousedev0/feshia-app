import { useMemo, useState } from 'react'
import { Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { RefreshCw } from 'lucide-react-native'
import {
  useAdminReports,
  useAdminUsers,
  useAuditLogs,
  useSystemSettings,
  useToggleUserStatus,
  useTriggerUniversitySync,
} from '@/api/adminApi'
import type { UserRole, UserStatus } from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate, formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

type AdminTab = 'telemetry' | 'accounts' | 'audit'
type AccountStatusFilter = 'ALL' | UserStatus
type AuditRoleFilter = 'ALL' | 'SUPER_ADMIN' | 'CUSTOMER_REP' | 'APPLICATION_ADMIN' | 'ARTICLE_ADMIN'

function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'REGISTERED_STUDENT':
      return 'Student'
    case 'CUSTOMER_REP':
      return 'Customer Rep'
    case 'APPLICATION_ADMIN':
      return 'App Admin'
    case 'ARTICLE_ADMIN':
      return 'Article Admin'
    case 'SUPER_ADMIN':
      return 'Super Admin'
  }
}

export default function SuperAdminDashboardScreen() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<AdminTab>('telemetry')
  const [accountFilter, setAccountFilter] = useState<AccountStatusFilter>('ALL')
  const [auditRoleFilter, setAuditRoleFilter] = useState<AuditRoleFilter>('ALL')
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)

  const reportsQuery = useAdminReports()
  const usersQuery = useAdminUsers()
  const settingsQuery = useSystemSettings()
  const logsQuery = useAuditLogs(auditRoleFilter)
  const toggleStatus = useToggleUserStatus()
  const syncMutation = useTriggerUniversitySync()

  const users = usersQuery.data ?? []
  const logs = logsQuery.data ?? []
  const syncHealth = settingsQuery.data?.syncHealth ?? []

  const accountCounts = useMemo(() => {
    let active = 0
    let inactive = 0
    for (const acc of users) {
      if (acc.status === 'ACTIVE') active += 1
      else inactive += 1
    }
    return { all: users.length, active, inactive }
  }, [users])

  const filteredUsers = useMemo(() => {
    if (accountFilter === 'ALL') return users
    return users.filter((u) => u.status === accountFilter)
  }, [users, accountFilter])

  const healthyProvidersCount = useMemo(
    () => syncHealth.filter((s) => s.status === 'HEALTHY').length,
    [syncHealth],
  )

  const isRefreshing =
    (activeTab === 'telemetry' && (reportsQuery.isRefetching || settingsQuery.isRefetching)) ||
    (activeTab === 'accounts' && usersQuery.isRefetching) ||
    (activeTab === 'audit' && logsQuery.isRefetching)

  const handleRefresh = () => {
    if (activeTab === 'telemetry') {
      void reportsQuery.refetch()
      void settingsQuery.refetch()
    } else if (activeTab === 'accounts') {
      void usersQuery.refetch()
    } else {
      void logsQuery.refetch()
    }
  }

  const handleManualSync = async () => {
    if (!user) return
    try {
      await syncMutation.mutateAsync({ actorId: user.id, actorName: user.name })
      Alert.alert('Sync Complete', 'University cache refreshed across providers.')
    } catch (err) {
      Alert.alert(
        'Sync Failed',
        err instanceof Error ? err.message : 'Unable to complete manual sync. Please try again.',
      )
    }
  }

  const handleToggleAccountStatus = async (userId: string) => {
    if (!user) return
    setPendingUserId(userId)
    try {
      await toggleStatus.mutateAsync({
        userId,
        actorId: user.id,
        actorName: user.name,
      })
    } catch (err) {
      Alert.alert(
        'Status Update Failed',
        err instanceof Error ? err.message : 'Unable to update account status.',
      )
    } finally {
      setPendingUserId(null)
    }
  }

  const tabs: { key: AdminTab; label: string }[] = [
    { key: 'telemetry', label: 'Telemetry & Sync' },
    { key: 'accounts', label: `Accounts (${users.length})` },
    { key: 'audit', label: `Audit (${logs.length})` },
  ]

  const accountFilters: { key: AccountStatusFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'All', count: accountCounts.all },
    { key: 'ACTIVE', label: 'Active', count: accountCounts.active },
    { key: 'INACTIVE', label: 'Inactive', count: accountCounts.inactive },
  ]

  const auditFilters: { key: AuditRoleFilter; label: string }[] = [
    { key: 'ALL', label: 'All Roles' },
    { key: 'SUPER_ADMIN', label: 'Super Admin' },
    { key: 'CUSTOMER_REP', label: 'Customer Rep' },
    { key: 'APPLICATION_ADMIN', label: 'App Admin' },
    { key: 'ARTICLE_ADMIN', label: 'Article Admin' },
  ]

  return (
    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
            />
          }
        >
          <ScreenHeader
            title="Super Admin Console"
            description="Platform telemetry, university sync health, account control, and audit logs."
            showBack
          />

          <View style={styles.segmentTrack} accessibilityRole="tablist">
            {tabs.map((tab) => {
              const selected = activeTab === tab.key
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${tab.label} tab`}
                  style={({ pressed }) => [
                    styles.segmentBtn,
                    selected && styles.segmentBtnActive,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setActiveTab(tab.key)}
                >
                  <Text
                    style={[styles.segmentText, selected && styles.segmentTextActive]}
                    maxFontSizeMultiplier={2}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>

          {activeTab === 'telemetry' ? (
            <View style={styles.section}>
              {reportsQuery.isLoading ? (
                <LoadingState label="Loading platform telemetry..." />
              ) : reportsQuery.isError ? (
                <EmptyState
                  title="Unable to load platform telemetry"
                  description="We could not retrieve enquiry and catalogue metrics. Check your connection and retry."
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading platform telemetry"
                      onPress={() => void reportsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : reportsQuery.data ? (
                <Card>
                  <CardHeader style={styles.cardHeader}>
                    <View style={styles.rowBetween}>
                      <CardTitle>Platform Telemetry</CardTitle>
                      <Badge variant="secondary">
                        {reportsQuery.data.conversionRate}% qualified
                      </Badge>
                    </View>
                  </CardHeader>
                  <CardContent style={styles.list}>
                    <View style={styles.metricGrid}>
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel} maxFontSizeMultiplier={2}>
                          Enquiries
                        </Text>
                        <Text style={styles.metricValue} maxFontSizeMultiplier={2}>
                          {reportsQuery.data.totalEnquiries}
                        </Text>
                      </View>
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel} maxFontSizeMultiplier={2}>
                          Qualified Leads
                        </Text>
                        <Text style={styles.metricValue} maxFontSizeMultiplier={2}>
                          {reportsQuery.data.qualifiedLeads}
                        </Text>
                      </View>
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel} maxFontSizeMultiplier={2}>
                          Students
                        </Text>
                        <Text style={styles.metricValue} maxFontSizeMultiplier={2}>
                          {reportsQuery.data.registeredStudents}
                        </Text>
                      </View>
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel} maxFontSizeMultiplier={2}>
                          Universities
                        </Text>
                        <Text style={styles.metricValue} maxFontSizeMultiplier={2}>
                          {reportsQuery.data.totalUniversities}
                        </Text>
                      </View>
                    </View>

                    {reportsQuery.data.byDestination.length > 0 ? (
                      <View style={styles.destBreakdown}>
                        <Text style={styles.subHeading} maxFontSizeMultiplier={2}>
                          Enquiries by Destination
                        </Text>
                        <View style={styles.destChipRow}>
                          {reportsQuery.data.byDestination.map((item) => (
                            <View key={item.country} style={styles.destPill}>
                              <Text style={styles.destPillName} maxFontSizeMultiplier={2}>
                                {item.country}
                              </Text>
                              <Text style={styles.destPillCount} maxFontSizeMultiplier={2}>
                                {item.enquiries}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    ) : null}
                  </CardContent>
                </Card>
              ) : (
                <EmptyState
                  title="No telemetry available"
                  description="Platform metrics will appear once enquiry and catalog records are available."
                />
              )}

              {settingsQuery.isLoading ? (
                <LoadingState label="Loading sync health..." />
              ) : settingsQuery.isError ? (
                <EmptyState
                  title="Unable to load sync health"
                  description="Could not retrieve university provider sync status or system settings."
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading sync health"
                      onPress={() => void settingsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : settingsQuery.data ? (
                <>
                  <Card>
                    <CardHeader style={styles.cardHeader}>
                      <View style={styles.rowBetween}>
                        <CardTitle>University Sync Health</CardTitle>
                        <StatusBadge
                          status={
                            healthyProvidersCount === syncHealth.length && syncHealth.length > 0
                              ? 'HEALTHY'
                              : 'DEGRADED'
                          }
                        />
                      </View>
                      <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                        Last full sync: {formatDateTime(settingsQuery.data.lastUniversitySyncAt)} · Every{' '}
                        {settingsQuery.data.apiSyncIntervalHours}h
                      </Text>
                    </CardHeader>
                    <CardContent style={styles.list}>
                      {syncHealth.length === 0 ? (
                        <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                          No sync providers registered.
                        </Text>
                      ) : (
                        syncHealth.map((s) => (
                          <View key={s.provider} style={styles.box}>
                            <View style={styles.rowBetween}>
                              <Text style={styles.itemTitle} maxFontSizeMultiplier={2}>
                                {s.provider}
                              </Text>
                              <StatusBadge status={s.status} />
                            </View>
                            <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                              {s.recordsCount.toLocaleString()} records · {formatDateTime(s.lastSync)}
                            </Text>
                          </View>
                        ))
                      )}
                      <Button
                        variant="accent"
                        fullWidth
                        style={styles.touchBtn}
                        icon={<RefreshCw size={15} color={colors.accentForeground} />}
                        loading={syncMutation.isPending}
                        disabled={syncMutation.isPending}
                        accessibilityRole="button"
                        accessibilityLabel="Trigger manual university directory sync"
                        onPress={() => void handleManualSync()}
                      >
                        Trigger Manual Sync
                      </Button>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader style={styles.cardHeader}>
                      <CardTitle>Runtime Governance</CardTitle>
                    </CardHeader>
                    <CardContent style={styles.list}>
                      <View style={styles.kvRow}>
                        <Text style={styles.kvLabel} maxFontSizeMultiplier={2}>
                          AI Deep Search
                        </Text>
                        <StatusBadge
                          status={settingsQuery.data.enableAiDeepSearch ? 'Active' : 'Inactive'}
                        />
                      </View>
                      <View style={styles.kvDivider} />
                      <View style={styles.kvRow}>
                        <Text style={styles.kvLabel} maxFontSizeMultiplier={2}>
                          AI Assistant Chatbot
                        </Text>
                        <StatusBadge
                          status={settingsQuery.data.enableAiChatbot ? 'Active' : 'Inactive'}
                        />
                      </View>
                      <View style={styles.kvDivider} />
                      <View style={styles.kvRow}>
                        <Text style={styles.kvLabel} maxFontSizeMultiplier={2}>
                          Invite Token Expiry
                        </Text>
                        <Text style={styles.kvValue} maxFontSizeMultiplier={2}>
                          {settingsQuery.data.invitationExpiryHours} hours
                        </Text>
                      </View>
                    </CardContent>
                  </Card>
                </>
              ) : null}
            </View>
          ) : null}

          {activeTab === 'accounts' ? (
            <View style={styles.section}>
              <View style={styles.filterRow}>
                {accountFilters.map((opt) => {
                  const selected = accountFilter === opt.key
                  return (
                    <Pressable
                      key={opt.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Filter accounts by ${opt.label}, ${opt.count} accounts`}
                      style={({ pressed }) => [
                        styles.filterChip,
                        selected && styles.filterChipActive,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setAccountFilter(opt.key)}
                    >
                      <Text
                        style={[styles.filterText, selected && styles.filterTextActive]}
                        maxFontSizeMultiplier={2}
                      >
                        {opt.label} ({opt.count})
                      </Text>
                    </Pressable>
                  )
                })}
              </View>

              {usersQuery.isLoading ? (
                <LoadingState label="Loading staff and student accounts..." />
              ) : usersQuery.isError ? (
                <EmptyState
                  title="Unable to load accounts"
                  description="We could not retrieve RBAC user accounts. Check your connection and retry."
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading user accounts"
                      onPress={() => void usersQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : filteredUsers.length === 0 ? (
                <EmptyState
                  title="No accounts match this filter"
                  description="Switch account status filters to view other staff or student accounts."
                  action={
                    accountFilter !== 'ALL' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={styles.touchBtn}
                        accessibilityLabel="Show all accounts"
                        onPress={() => setAccountFilter('ALL')}
                      >
                        Show All Accounts
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <View style={styles.list}>
                  {filteredUsers.map((acc) => {
                    const isSelf = acc.id === user?.id
                    const isMutatingThis = pendingUserId === acc.id && toggleStatus.isPending
                    return (
                      <Card key={acc.id}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.rowBetween}>
                            <Text style={styles.itemTitle} maxFontSizeMultiplier={2}>
                              {acc.name}
                            </Text>
                            <StatusBadge status={acc.status} />
                          </View>

                          <View style={styles.badgeCluster}>
                            <Badge variant="outline">{formatRoleLabel(acc.role)}</Badge>
                            {isSelf ? <Badge variant="secondary">Current Session</Badge> : null}
                          </View>

                          <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                            {acc.email} · Joined {formatDate(acc.createdAt)}
                          </Text>

                          {!isSelf ? (
                            <Button
                              size="sm"
                              variant={acc.status === 'ACTIVE' ? 'outline' : 'primary'}
                              style={styles.touchBtn}
                              fullWidth
                              loading={isMutatingThis}
                              disabled={toggleStatus.isPending}
                              accessibilityRole="button"
                              accessibilityLabel={`${acc.status === 'ACTIVE' ? 'Deactivate' : 'Activate'} account for ${acc.name}`}
                              onPress={() => void handleToggleAccountStatus(acc.id)}
                            >
                              {acc.status === 'ACTIVE' ? 'Deactivate Account' : 'Activate Account'}
                            </Button>
                          ) : null}
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          ) : null}

          {activeTab === 'audit' ? (
            <View style={styles.section}>
              <View style={styles.filterRow}>
                {auditFilters.map((opt) => {
                  const selected = auditRoleFilter === opt.key
                  return (
                    <Pressable
                      key={opt.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Filter audit logs by ${opt.label}`}
                      style={({ pressed }) => [
                        styles.filterChip,
                        selected && styles.filterChipActive,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setAuditRoleFilter(opt.key)}
                    >
                      <Text
                        style={[styles.filterText, selected && styles.filterTextActive]}
                        maxFontSizeMultiplier={2}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>

              {logsQuery.isLoading ? (
                <LoadingState label="Loading audit logs..." />
              ) : logsQuery.isError ? (
                <EmptyState
                  title="Unable to load audit logs"
                  description="We could not retrieve system audit records. Check your connection and retry."
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading audit logs"
                      onPress={() => void logsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : logs.length === 0 ? (
                <EmptyState
                  title="No audit events recorded"
                  description="No governance or operational actions match the selected role filter."
                  action={
                    auditRoleFilter !== 'ALL' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={styles.touchBtn}
                        accessibilityLabel="Show audit logs for all roles"
                        onPress={() => setAuditRoleFilter('ALL')}
                      >
                        Show All Roles
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <View style={styles.list}>
                  {logs.slice(0, 15).map((log) => {
                    const metaEntries = Object.entries(log.metadata ?? {})
                    return (
                      <Card key={log.id}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.rowBetween}>
                            <Badge variant="outline">{log.action}</Badge>
                            <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                              {formatDateTime(log.createdAt)}
                            </Text>
                          </View>

                          <Text style={styles.logActor} maxFontSizeMultiplier={2}>
                            {log.actorName} ({formatRoleLabel(log.actorRole)}) → {log.entityType}{' '}
                            {log.entityId}
                          </Text>

                          {metaEntries.length > 0 ? (
                            <View style={styles.metaRow}>
                              {metaEntries.map(([k, v]) => (
                                <View key={k} style={styles.metaChip}>
                                  <Text style={styles.metaText} maxFontSizeMultiplier={2}>
                                    {k}: {v}
                                  </Text>
                                </View>
                              ))}
                            </View>
                          ) : null}
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingTop: 12, paddingBottom: 40, gap: 16 },
  segmentTrack: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minWidth: 100,
    minHeight: MIN_TAP,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  segmentTextActive: {
    color: colors.foreground,
    fontWeight: '700',
  },
  section: {
    gap: 14,
  },
  cardHeader: {
    gap: 6,
  },
  cardBody: {
    paddingTop: 16,
    paddingBottom: 16,
    gap: 10,
  },
  list: {
    gap: 12,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCell: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.foreground,
  },
  destBreakdown: {
    gap: 8,
    paddingTop: 2,
  },
  subHeading: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  destChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  destPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  destPillName: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.foreground,
  },
  destPillCount: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.accent,
  },
  box: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    padding: 12,
    gap: 4,
  },
  rowBetween: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemTitle: {
    flexShrink: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  itemSub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  kvRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 2,
  },
  kvDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  kvLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  kvValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  filterTextActive: {
    color: colors.primaryForeground,
    fontWeight: '700',
  },
  badgeCluster: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  logActor: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    color: colors.foreground,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  metaText: {
    fontSize: 11.5,
    color: colors.mutedForeground,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  pressed: {
    opacity: 0.85,
  },
})

