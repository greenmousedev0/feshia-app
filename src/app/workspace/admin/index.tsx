import { useMemo, useState } from 'react'
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Download,
  Edit3,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react-native'
import {
  DEFAULT_SYNC_COUNTRIES,
  PAYMENT_STATS_PERIODS,
  formatCurrency,
  useAdminCountries,
  useAdminPaymentDetail,
  useAdminPaymentSettings,
  useAdminPaymentStats,
  useAdminPayments,
  useAdminReports,
  useAdminUniversities,
  useAdminUsers,
  useAuditLogs,
  useCreateAdminUser,
  useDeleteAdminUser,
  useDownloadPaymentReceipt,
  useReindexEmbeddings,
  useResendUserVerification,
  useSystemSettings,
  useToggleUniversityFeatured,
  useToggleUserStatus,
  useTriggerUniversitySync,
  useUpdateAdminUser,
  useUpdatePaymentSettings,
  useUpdateSystemSettings,
} from '@/api/adminApi'
import { extract_message } from '@/api/client'
import type {
  PaymentStatsPeriod,
  User,
  UserRole,
  UserStatus,
} from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input, TextArea } from '@/components/ui/Input'
import { SelectModal, type SelectOption } from '@/components/ui/SelectModal'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate, formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

type AdminTab =
  | 'telemetry'
  | 'accounts'
  | 'payments'
  | 'universities'
  | 'settings'
  | 'audit'

type AccountStatusFilter = 'ALL' | UserStatus
type AuditRoleFilter =
  | 'ALL'
  | 'SUPER_ADMIN'
  | 'CUSTOMER_REP'
  | 'APPLICATION_ADMIN'
  | 'ARTICLE_ADMIN'
  | 'REGISTERED_STUDENT'
type PaymentStatusFilter = 'ALL' | 'PAID' | 'PENDING' | 'FAILED'

const ROLE_OPTIONS: SelectOption[] = [
  { label: 'Super Admin', value: 'SUPER_ADMIN' },
  { label: 'Customer Rep', value: 'CUSTOMER_REP' },
  { label: 'Application Admin', value: 'APPLICATION_ADMIN' },
  { label: 'Article Admin', value: 'ARTICLE_ADMIN' },
  { label: 'Registered Student', value: 'REGISTERED_STUDENT' },
]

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
  const insets = useSafeAreaInsets()

  const [activeTab, setActiveTab] = useState<AdminTab>('telemetry')

  // Accounts state
  const [accountFilter, setAccountFilter] = useState<AccountStatusFilter>('ALL')
  const [accountSearch, setAccountSearch] = useState('')
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [userFormName, setUserFormName] = useState('')
  const [userFormEmail, setUserFormEmail] = useState('')
  const [userFormPhone, setUserFormPhone] = useState('')
  const [userFormPassword, setUserFormPassword] = useState('')
  const [userFormRole, setUserFormRole] = useState<UserRole>('CUSTOMER_REP')
  const [userFormError, setUserFormError] = useState<string | null>(null)

  // Payments state
  const [statsPeriod, setStatsPeriod] = useState<PaymentStatsPeriod>('all_time')
  const [paymentSearch, setPaymentSearch] = useState('')
  const [paymentStatusFilter, setPaymentStatusFilter] =
    useState<PaymentStatusFilter>('ALL')
  const [paymentPage, setPaymentPage] = useState(1)
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null)
  const [draftFeeEnabled, setDraftFeeEnabled] = useState<boolean | null>(null)
  const [draftFeeAmount, setDraftFeeAmount] = useState<string | null>(null)
  const [draftFeeCurrency, setDraftFeeCurrency] = useState<string | null>(null)
  const [draftFeeDescription, setDraftFeeDescription] = useState<string | null>(
    null,
  )

  // Universities state
  const [uniSearch, setUniSearch] = useState('')
  const [uniCountry, setUniCountry] = useState('ALL')
  const [uniFeaturedOnly, setUniFeaturedOnly] = useState(false)
  const [uniPage, setUniPage] = useState(1)

  // Settings state
  const [draftExpiryHours, setDraftExpiryHours] = useState<string | null>(null)
  const [draftSyncCountries, setDraftSyncCountries] = useState<string[] | null>(
    null,
  )
  const [forceReindex, setForceReindex] = useState(false)

  // Audit logs state
  const [auditRoleFilter, setAuditRoleFilter] = useState<AuditRoleFilter>('ALL')
  const [auditSearch, setAuditSearch] = useState('')
  const [auditPage, setAuditPage] = useState(1)

  // Queries
  const reportsQuery = useAdminReports()
  const usersQuery = useAdminUsers()
  const settingsQuery = useSystemSettings()
  const countriesQuery = useAdminCountries()
  const logsQuery = useAuditLogs({
    role: auditRoleFilter,
    search: auditSearch,
    page: auditPage,
  })
  const universitiesQuery = useAdminUniversities({
    search: uniSearch,
    country: uniCountry,
    featuredOnly: uniFeaturedOnly,
    page: uniPage,
    limit: 20,
  })
  const paymentSettingsQuery = useAdminPaymentSettings()
  const paymentStatsQuery = useAdminPaymentStats(statsPeriod)
  const paymentsQuery = useAdminPayments({
    page: paymentPage,
    limit: 20,
    search: paymentSearch,
    status: paymentStatusFilter,
  })
  const paymentDetailQuery = useAdminPaymentDetail(selectedPaymentId)

  // Mutations
  const createUser = useCreateAdminUser()
  const updateUser = useUpdateAdminUser()
  const toggleStatus = useToggleUserStatus()
  const deleteUser = useDeleteAdminUser()
  const resendVerification = useResendUserVerification()
  const updateSettings = useUpdateSystemSettings()
  const syncMutation = useTriggerUniversitySync()
  const reindexMutation = useReindexEmbeddings()
  const toggleFeatured = useToggleUniversityFeatured()
  const updatePaymentSettings = useUpdatePaymentSettings()
  const downloadReceipt = useDownloadPaymentReceipt()

  // Derived form values (server data overridden by local drafts)
  const expiryHoursInput =
    draftExpiryHours ??
    String(settingsQuery.data?.invitation_token_expiry_hours ?? 72)
  const syncCountriesInput = useMemo(
    () =>
      draftSyncCountries ??
      settingsQuery.data?.university_sync_countries ??
      DEFAULT_SYNC_COUNTRIES,
    [draftSyncCountries, settingsQuery.data?.university_sync_countries],
  )
  const feeEnabled =
    draftFeeEnabled ?? paymentSettingsQuery.data?.enabled ?? true
  const feeAmount =
    draftFeeAmount ?? String(paymentSettingsQuery.data?.amount ?? 50000)
  const feeCurrency =
    draftFeeCurrency ?? paymentSettingsQuery.data?.currency ?? 'NGN'
  const feeDescription =
    draftFeeDescription ??
    paymentSettingsQuery.data?.description ??
    'FESHIA Application Processing Fee'

  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data])
  const syncHealth = useMemo(
    () =>
      reportsQuery.data?.syncHealth ?? settingsQuery.data?.syncHealth ?? [],
    [reportsQuery.data?.syncHealth, settingsQuery.data?.syncHealth],
  )
  const recentSources = useMemo(
    () =>
      reportsQuery.data?.recentSources ??
      settingsQuery.data?.recentSources ??
      [],
    [reportsQuery.data?.recentSources, settingsQuery.data?.recentSources],
  )

  const accountCounts = useMemo(() => {
    let active = 0
    let inactive = 0
    let suspended = 0
    for (const acc of users) {
      if (acc.status === 'ACTIVE') active += 1
      else if (acc.status === 'SUSPENDED') suspended += 1
      else inactive += 1
    }
    return { all: users.length, active, inactive, suspended }
  }, [users])

  const filteredUsers = useMemo(() => {
    const q = accountSearch.trim().toLowerCase()
    return users.filter((u) => {
      if (accountFilter !== 'ALL' && u.status !== accountFilter) return false
      if (!q) return true
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [users, accountFilter, accountSearch])

  const healthyProvidersCount = useMemo(
    () =>
      syncHealth.filter(
        (s) => s.status === 'HEALTHY' || s.status === 'SUCCESS',
      ).length,
    [syncHealth],
  )

  const countryFilterOptions = useMemo<SelectOption[]>(() => {
    const list = countriesQuery.data ?? DEFAULT_SYNC_COUNTRIES
    return [
      { label: 'All Countries', value: 'ALL' },
      ...list.map((c) => ({ label: c, value: c })),
    ]
  }, [countriesQuery.data])

  const allSyncCountryChoices = useMemo(() => {
    const set = new Set<string>([
      ...DEFAULT_SYNC_COUNTRIES,
      ...(countriesQuery.data ?? []),
      ...syncCountriesInput,
    ])
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [countriesQuery.data, syncCountriesInput])

  const isRefreshing =
    (activeTab === 'telemetry' &&
      (reportsQuery.isRefetching || settingsQuery.isRefetching)) ||
    (activeTab === 'accounts' && usersQuery.isRefetching) ||
    (activeTab === 'payments' &&
      (paymentStatsQuery.isRefetching ||
        paymentsQuery.isRefetching ||
        paymentSettingsQuery.isRefetching)) ||
    (activeTab === 'universities' && universitiesQuery.isRefetching) ||
    (activeTab === 'settings' && settingsQuery.isRefetching) ||
    (activeTab === 'audit' && logsQuery.isRefetching)

  const handleRefresh = () => {
    if (activeTab === 'telemetry') {
      void reportsQuery.refetch()
      void settingsQuery.refetch()
    } else if (activeTab === 'accounts') {
      void usersQuery.refetch()
    } else if (activeTab === 'payments') {
      void paymentStatsQuery.refetch()
      void paymentSettingsQuery.refetch()
      void paymentsQuery.refetch()
    } else if (activeTab === 'universities') {
      void universitiesQuery.refetch()
      void countriesQuery.refetch()
    } else if (activeTab === 'settings') {
      void settingsQuery.refetch()
      void countriesQuery.refetch()
    } else {
      void logsQuery.refetch()
    }
  }

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const openCreateUserModal = () => {
    setEditingUser(null)
    setUserFormName('')
    setUserFormEmail('')
    setUserFormPhone('')
    setUserFormPassword('')
    setUserFormRole('CUSTOMER_REP')
    setUserFormError(null)
    setUserModalOpen(true)
  }

  const openEditUserModal = (target: User) => {
    setEditingUser(target)
    setUserFormName(target.name)
    setUserFormEmail(target.email)
    setUserFormPhone(target.phone ?? '')
    setUserFormPassword('')
    setUserFormRole(target.role)
    setUserFormError(null)
    setUserModalOpen(true)
  }

  const handleSaveUser = async () => {
    if (!userFormName.trim()) {
      setUserFormError('Full name is required.')
      return
    }
    if (!editingUser) {
      if (!userFormEmail.trim()) {
        setUserFormError('Email address is required.')
        return
      }
      if (userFormPassword.length < 6) {
        setUserFormError('Password must be at least 6 characters.')
        return
      }
    }
    setUserFormError(null)
    try {
      if (editingUser) {
        await updateUser.mutateAsync({
          userId: editingUser.id,
          name: userFormName.trim(),
          phone: userFormPhone.trim(),
          role: userFormRole,
          actorId: user?.id,
          actorName: user?.name,
        })
      } else {
        await createUser.mutateAsync({
          name: userFormName.trim(),
          email: userFormEmail.trim(),
          phone: userFormPhone.trim(),
          password: userFormPassword,
          role: userFormRole,
          actorId: user?.id,
          actorName: user?.name,
        })
      }
      setUserModalOpen(false)
    } catch (err) {
      setUserFormError(extract_message(err, 'Unable to save user account.'))
    }
  }

  const handleToggleAccountStatus = async (
    target: User,
    nextStatus: UserStatus,
  ) => {
    setPendingUserId(target.id)
    try {
      await toggleStatus.mutateAsync({
        userId: target.id,
        status: nextStatus,
        actorId: user?.id,
        actorName: user?.name,
      })
    } catch (err) {
      Alert.alert(
        'Status Update Failed',
        extract_message(err, 'Unable to update account status.'),
      )
    } finally {
      setPendingUserId(null)
    }
  }

  const handleResendVerification = async (target: User) => {
    setPendingUserId(target.id)
    try {
      const res = await resendVerification.mutateAsync(target.id)
      Alert.alert('Verification Sent', res.message)
    } catch (err) {
      Alert.alert(
        'Resend Failed',
        extract_message(err, 'Unable to resend verification email.'),
      )
    } finally {
      setPendingUserId(null)
    }
  }

  const handleDeleteUser = (target: User) => {
    Alert.alert(
      'Delete User Account',
      `Are you sure you want to permanently delete ${target.name} (${target.email})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setPendingUserId(target.id)
              try {
                await deleteUser.mutateAsync({
                  userId: target.id,
                  actorId: user?.id,
                  actorName: user?.name,
                })
              } catch (err) {
                Alert.alert(
                  'Delete Failed',
                  extract_message(err, 'Unable to delete user account.'),
                )
              } finally {
                setPendingUserId(null)
              }
            })()
          },
        },
      ],
    )
  }

  const handleManualSync = async () => {
    try {
      await syncMutation.mutateAsync({
        countries:
          syncCountriesInput.length > 0
            ? syncCountriesInput
            : DEFAULT_SYNC_COUNTRIES,
        actorId: user?.id,
        actorName: user?.name,
      })
      Alert.alert(
        'Sync Triggered',
        'University directory sync has been triggered across providers.',
      )
    } catch (err) {
      Alert.alert(
        'Sync Failed',
        extract_message(err, 'Unable to trigger university sync.'),
      )
    }
  }

  const handleSaveSettings = async () => {
    const parsedHours = Number(expiryHoursInput)
    if (!Number.isFinite(parsedHours) || parsedHours < 1) {
      Alert.alert(
        'Invalid Expiry',
        'Invitation token expiry must be a positive number of hours.',
      )
      return
    }
    try {
      await updateSettings.mutateAsync({
        invitation_token_expiry_hours: Math.round(parsedHours),
        university_sync_countries: syncCountriesInput,
      })
      setDraftExpiryHours(null)
      setDraftSyncCountries(null)
      Alert.alert('Settings Saved', 'System settings have been updated.')
    } catch (err) {
      Alert.alert(
        'Save Failed',
        extract_message(err, 'Unable to update system settings.'),
      )
    }
  }

  const handleReindexEmbeddings = async () => {
    try {
      const res = await reindexMutation.mutateAsync({
        entityType: 'all',
        forceReindex,
      })
      Alert.alert('Embeddings Reindex', res.message)
    } catch (err) {
      Alert.alert(
        'Reindex Failed',
        extract_message(err, 'Unable to reindex AI search embeddings.'),
      )
    }
  }

  const handleSavePaymentSettings = async () => {
    const parsedAmount = Number(feeAmount)
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      Alert.alert(
        'Invalid Fee Amount',
        'Please enter a valid non-negative processing fee amount.',
      )
      return
    }
    try {
      await updatePaymentSettings.mutateAsync({
        enabled: feeEnabled,
        amount: parsedAmount,
        currency: feeCurrency.trim() || 'NGN',
        description:
          feeDescription.trim() || 'FESHIA Application Processing Fee',
      })
      setDraftFeeEnabled(null)
      setDraftFeeAmount(null)
      setDraftFeeCurrency(null)
      setDraftFeeDescription(null)
      Alert.alert(
        'Payment Settings Saved',
        'Application fee configuration has been updated.',
      )
    } catch (err) {
      Alert.alert(
        'Update Failed',
        extract_message(err, 'Unable to update payment settings.'),
      )
    }
  }

  const handleDownloadReceipt = async (
    paymentId: string,
    reference?: string | null,
  ) => {
    try {
      const res = await downloadReceipt.mutateAsync({ paymentId, reference })
      Alert.alert('Receipt Ready', `Saved ${res.filename}.`)
    } catch (err) {
      Alert.alert(
        'Receipt Download Failed',
        extract_message(err, 'Unable to download payment receipt.'),
      )
    }
  }

  const toggleSyncCountry = (country: string) => {
    setDraftSyncCountries((prev) => {
      const current = prev ?? syncCountriesInput
      return current.includes(country)
        ? current.filter((c) => c !== country)
        : [...current, country]
    })
  }

  // ---------------------------------------------------------------------------
  // Tab Definitions
  // ---------------------------------------------------------------------------

  const tabs: { key: AdminTab; label: string }[] = [
    { key: 'telemetry', label: 'Telemetry' },
    { key: 'accounts', label: `Users (${users.length})` },
    { key: 'payments', label: 'Payments' },
    { key: 'universities', label: 'Universities' },
    { key: 'settings', label: 'Settings' },
    { key: 'audit', label: 'Audit' },
  ]

  const accountFilters: {
    key: AccountStatusFilter
    label: string
    count: number
  }[] = [
    { key: 'ALL', label: 'All', count: accountCounts.all },
    { key: 'ACTIVE', label: 'Active', count: accountCounts.active },
    { key: 'INACTIVE', label: 'Inactive', count: accountCounts.inactive },
    { key: 'SUSPENDED', label: 'Suspended', count: accountCounts.suspended },
  ]

  const auditFilters: { key: AuditRoleFilter; label: string }[] = [
    { key: 'ALL', label: 'All Roles' },
    { key: 'SUPER_ADMIN', label: 'Super Admin' },
    { key: 'CUSTOMER_REP', label: 'Customer Rep' },
    { key: 'APPLICATION_ADMIN', label: 'App Admin' },
    { key: 'ARTICLE_ADMIN', label: 'Article Admin' },
    { key: 'REGISTERED_STUDENT', label: 'Student' },
  ]

  const paymentStatusOptions: { key: PaymentStatusFilter; label: string }[] = [
    { key: 'ALL', label: 'All' },
    { key: 'PAID', label: 'Paid' },
    { key: 'PENDING', label: 'Pending' },
    { key: 'FAILED', label: 'Failed' },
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
            description="Platform telemetry, users, payments, university directory, system settings, and audit logs."
            showBack
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.segmentTrack}
            accessibilityRole="tablist"
          >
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
                    style={[
                      styles.segmentText,
                      selected && styles.segmentTextActive,
                    ]}
                    maxFontSizeMultiplier={2}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>

          {/* =============================================================== */}
          {/* 1. TELEMETRY & SYNC HEALTH                                      */}
          {/* =============================================================== */}
          {activeTab === 'telemetry' ? (
            <View style={styles.section}>
              {reportsQuery.isLoading ? (
                <LoadingState label="Loading platform telemetry..." />
              ) : reportsQuery.isError ? (
                <EmptyState
                  title="Unable to load platform telemetry"
                  description={extract_message(
                    reportsQuery.error,
                    'We could not retrieve enquiry and application reports.',
                  )}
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
                        {reportsQuery.data.cachedUniversities} universities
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
                          Invitations Sent
                        </Text>
                        <Text style={styles.metricValue} maxFontSizeMultiplier={2}>
                          {reportsQuery.data.invitationsSent}
                        </Text>
                      </View>
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel} maxFontSizeMultiplier={2}>
                          Invitations Used
                        </Text>
                        <Text style={styles.metricValue} maxFontSizeMultiplier={2}>
                          {reportsQuery.data.invitationsUsed}
                        </Text>
                      </View>
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel} maxFontSizeMultiplier={2}>
                          Linked Students
                        </Text>
                        <Text style={styles.metricValue} maxFontSizeMultiplier={2}>
                          {reportsQuery.data.registeredStudentsLinked}
                        </Text>
                      </View>
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel} maxFontSizeMultiplier={2}>
                          Transferred Apps
                        </Text>
                        <Text style={styles.metricValue} maxFontSizeMultiplier={2}>
                          {reportsQuery.data.transferredApplications}
                        </Text>
                      </View>
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel} maxFontSizeMultiplier={2}>
                          Applications Total
                        </Text>
                        <Text style={styles.metricValue} maxFontSizeMultiplier={2}>
                          {reportsQuery.data.applicationsTotal}
                        </Text>
                      </View>
                    </View>

                    {Object.keys(reportsQuery.data.byStatus).length > 0 ? (
                      <View style={styles.destBreakdown}>
                        <Text style={styles.subHeading} maxFontSizeMultiplier={2}>
                          Leads by Status
                        </Text>
                        <View style={styles.destChipRow}>
                          {Object.entries(reportsQuery.data.byStatus).map(
                            ([label, count]) => (
                              <View key={label} style={styles.destPill}>
                                <Text
                                  style={styles.destPillName}
                                  maxFontSizeMultiplier={2}
                                >
                                  {label}
                                </Text>
                                <Text
                                  style={styles.destPillCount}
                                  maxFontSizeMultiplier={2}
                                >
                                  {count}
                                </Text>
                              </View>
                            ),
                          )}
                        </View>
                      </View>
                    ) : null}

                    {Object.keys(reportsQuery.data.bySource).length > 0 ? (
                      <View style={styles.destBreakdown}>
                        <Text style={styles.subHeading} maxFontSizeMultiplier={2}>
                          Leads by Source
                        </Text>
                        <View style={styles.destChipRow}>
                          {Object.entries(reportsQuery.data.bySource).map(
                            ([label, count]) => (
                              <View key={label} style={styles.destPill}>
                                <Text
                                  style={styles.destPillName}
                                  maxFontSizeMultiplier={2}
                                >
                                  {label}
                                </Text>
                                <Text
                                  style={styles.destPillCount}
                                  maxFontSizeMultiplier={2}
                                >
                                  {count}
                                </Text>
                              </View>
                            ),
                          )}
                        </View>
                      </View>
                    ) : null}

                    {Object.keys(reportsQuery.data.applicationsByStage).length >
                    0 ? (
                      <View style={styles.destBreakdown}>
                        <Text style={styles.subHeading} maxFontSizeMultiplier={2}>
                          Applications by Stage
                        </Text>
                        <View style={styles.destChipRow}>
                          {Object.entries(
                            reportsQuery.data.applicationsByStage,
                          ).map(([stage, count]) => (
                            <View key={stage} style={styles.destPill}>
                              <Text
                                style={styles.destPillName}
                                maxFontSizeMultiplier={2}
                              >
                                {stage}
                              </Text>
                              <Text
                                style={styles.destPillCount}
                                maxFontSizeMultiplier={2}
                              >
                                {count}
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
                  description="Platform metrics will appear once enquiry and application records are available."
                />
              )}

              <Card>
                <CardHeader style={styles.cardHeader}>
                  <View style={styles.rowBetween}>
                    <CardTitle>University Sync Health</CardTitle>
                    <StatusBadge
                      status={
                        healthyProvidersCount === syncHealth.length &&
                        syncHealth.length > 0
                          ? 'HEALTHY'
                          : 'DEGRADED'
                      }
                    />
                  </View>
                  <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                    Last sync:{' '}
                    {formatDateTime(
                      reportsQuery.data?.lastSyncedAt ??
                        settingsQuery.data?.lastUniversitySyncAt,
                    )}{' '}
                    · Total upserted:{' '}
                    {(
                      reportsQuery.data?.totalUpserted ??
                      settingsQuery.data?.totalUpserted ??
                      0
                    ).toLocaleString()}
                  </Text>
                </CardHeader>
                <CardContent style={styles.list}>
                  {syncHealth.length === 0 ? (
                    <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                      No sync providers reported yet.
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
                          {s.recordsCount.toLocaleString()} records ·{' '}
                          {formatDateTime(s.lastSync)}
                          {s.durationMs !== undefined
                            ? ` · ${s.durationMs}ms`
                            : ''}
                        </Text>
                        {s.error ? (
                          <Text
                            style={styles.errorText}
                            maxFontSizeMultiplier={2}
                          >
                            {s.error}
                          </Text>
                        ) : null}
                      </View>
                    ))
                  )}

                  {recentSources.length > 0 ? (
                    <View style={styles.destBreakdown}>
                      <Text style={styles.subHeading} maxFontSizeMultiplier={2}>
                        Recent Synced Sources
                      </Text>
                      {recentSources.slice(0, 5).map((src) => (
                        <View
                          key={`${src.id}-${src.sourceUrl}`}
                          style={styles.box}
                        >
                          <View style={styles.rowBetween}>
                            <Badge variant="outline">{src.provider}</Badge>
                            <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                              {formatDateTime(src.lastSyncedAt)}
                            </Text>
                          </View>
                          <Text
                            style={styles.itemSub}
                            numberOfLines={1}
                            maxFontSizeMultiplier={2}
                          >
                            {src.sourceUrl}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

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
            </View>
          ) : null}

          {/* =============================================================== */}
          {/* 2. USERS CRUD                                                   */}
          {/* =============================================================== */}
          {activeTab === 'accounts' ? (
            <View style={styles.section}>
              <View style={styles.rowBetween}>
                <View style={styles.searchWrap}>
                  <Search size={16} color={colors.mutedForeground} />
                  <Input
                    value={accountSearch}
                    onChangeText={setAccountSearch}
                    placeholder="Search users by name, email, phone..."
                    accessibilityLabel="Search user accounts"
                    style={styles.searchInput}
                  />
                </View>
                <Button
                  variant="accent"
                  size="sm"
                  style={styles.touchBtn}
                  icon={<Plus size={16} color={colors.accentForeground} />}
                  accessibilityRole="button"
                  accessibilityLabel="Create new user account"
                  onPress={openCreateUserModal}
                >
                  Create
                </Button>
              </View>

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
                        style={[
                          styles.filterText,
                          selected && styles.filterTextActive,
                        ]}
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
                  description={extract_message(
                    usersQuery.error,
                    'We could not retrieve RBAC user accounts.',
                  )}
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
                  description="Adjust your search or status filter to view other accounts."
                  action={
                    accountFilter !== 'ALL' || accountSearch ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={styles.touchBtn}
                        accessibilityLabel="Reset account filters"
                        onPress={() => {
                          setAccountFilter('ALL')
                          setAccountSearch('')
                        }}
                      >
                        Reset Filters
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <View style={styles.list}>
                  {filteredUsers.map((acc) => {
                    const isSelf = acc.id === user?.id
                    const isBusy = pendingUserId === acc.id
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
                            <Badge variant="outline">
                              {formatRoleLabel(acc.role)}
                            </Badge>
                            {isSelf ? (
                              <Badge variant="secondary">Current Session</Badge>
                            ) : null}
                            {acc.emailVerifiedAt ? (
                              <Badge variant="success">Verified</Badge>
                            ) : (
                              <Badge variant="warning">Unverified</Badge>
                            )}
                          </View>

                          <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                            {acc.email}
                            {acc.phone ? ` · ${acc.phone}` : ''}
                            {acc.createdAt
                              ? ` · Joined ${formatDate(acc.createdAt)}`
                              : ''}
                          </Text>

                          <View style={styles.actionRow}>
                            <Button
                              size="sm"
                              variant="outline"
                              style={[styles.touchBtn, styles.actionFlex]}
                              icon={<Edit3 size={14} color={colors.foreground} />}
                              disabled={isBusy}
                              accessibilityRole="button"
                              accessibilityLabel={`Edit ${acc.name}`}
                              onPress={() => openEditUserModal(acc)}
                            >
                              Edit
                            </Button>

                            {!isSelf ? (
                              <Button
                                size="sm"
                                variant={
                                  acc.status === 'ACTIVE' ? 'outline' : 'primary'
                                }
                                style={[styles.touchBtn, styles.actionFlex]}
                                loading={isBusy && toggleStatus.isPending}
                                disabled={isBusy}
                                accessibilityRole="button"
                                accessibilityLabel={`${
                                  acc.status === 'ACTIVE'
                                    ? 'Deactivate'
                                    : 'Activate'
                                } account for ${acc.name}`}
                                onPress={() =>
                                  void handleToggleAccountStatus(
                                    acc,
                                    acc.status === 'ACTIVE'
                                      ? 'INACTIVE'
                                      : 'ACTIVE',
                                  )
                                }
                              >
                                {acc.status === 'ACTIVE'
                                  ? 'Deactivate'
                                  : 'Activate'}
                              </Button>
                            ) : null}
                          </View>

                          {!isSelf ? (
                            <View style={styles.actionRow}>
                              <Button
                                size="sm"
                                variant="secondary"
                                style={[styles.touchBtn, styles.actionFlex]}
                                icon={
                                  <Mail
                                    size={14}
                                    color={colors.secondaryForeground}
                                  />
                                }
                                loading={isBusy && resendVerification.isPending}
                                disabled={isBusy}
                                accessibilityRole="button"
                                accessibilityLabel={`Resend verification email to ${acc.name}`}
                                onPress={() => void handleResendVerification(acc)}
                              >
                                Resend Verify
                              </Button>

                              {acc.status !== 'SUSPENDED' ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  style={styles.touchBtn}
                                  disabled={isBusy}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Suspend ${acc.name}`}
                                  onPress={() =>
                                    void handleToggleAccountStatus(
                                      acc,
                                      'SUSPENDED',
                                    )
                                  }
                                >
                                  Suspend
                                </Button>
                              ) : null}

                              <Button
                                size="sm"
                                variant="destructive"
                                style={styles.touchBtn}
                                icon={<Trash2 size={14} color="#FFFFFF" />}
                                loading={isBusy && deleteUser.isPending}
                                disabled={isBusy}
                                accessibilityRole="button"
                                accessibilityLabel={`Delete ${acc.name}`}
                                onPress={() => handleDeleteUser(acc)}
                              >
                                Delete
                              </Button>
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

          {/* =============================================================== */}
          {/* 3. PAYMENTS ADMIN & FEE SETTINGS                                */}
          {/* =============================================================== */}
          {activeTab === 'payments' ? (
            <View style={styles.section}>
              {/* Payment Stats */}
              <Card>
                <CardHeader style={styles.cardHeader}>
                  <View style={styles.rowBetween}>
                    <CardTitle>Payment Statistics</CardTitle>
                    {paymentStatsQuery.data?.growthPercent !== null &&
                    paymentStatsQuery.data?.growthPercent !== undefined ? (
                      <Badge
                        variant={
                          paymentStatsQuery.data.growthPercent >= 0
                            ? 'success'
                            : 'destructive'
                        }
                      >
                        {paymentStatsQuery.data.growthPercent >= 0 ? '+' : ''}
                        {paymentStatsQuery.data.growthPercent}%
                      </Badge>
                    ) : null}
                  </View>
                  <SelectModal
                    title="Select Statistics Period"
                    value={statsPeriod}
                    options={PAYMENT_STATS_PERIODS}
                    onValueChange={(v) =>
                      setStatsPeriod(v as PaymentStatsPeriod)
                    }
                  />
                </CardHeader>
                <CardContent style={styles.list}>
                  {paymentStatsQuery.isLoading ? (
                    <LoadingState label="Loading payment stats..." />
                  ) : paymentStatsQuery.isError ? (
                    <EmptyState
                      title="Unable to load payment stats"
                      description={extract_message(
                        paymentStatsQuery.error,
                        'Could not retrieve payment statistics.',
                      )}
                      action={
                        <Button
                          variant="accent"
                          size="sm"
                          style={styles.touchBtn}
                          accessibilityLabel="Retry loading payment stats"
                          onPress={() => void paymentStatsQuery.refetch()}
                        >
                          Retry
                        </Button>
                      }
                    />
                  ) : paymentStatsQuery.data ? (
                    <>
                      <View style={styles.metricGrid}>
                        <View style={styles.metricCell}>
                          <Text
                            style={styles.metricLabel}
                            maxFontSizeMultiplier={2}
                          >
                            Total Revenue
                          </Text>
                          <Text
                            style={styles.metricValue}
                            maxFontSizeMultiplier={2}
                          >
                            {formatCurrency(
                              paymentStatsQuery.data.revenueAmount,
                              paymentStatsQuery.data.revenueCurrency,
                            )}
                          </Text>
                        </View>
                        <View style={styles.metricCell}>
                          <Text
                            style={styles.metricLabel}
                            maxFontSizeMultiplier={2}
                          >
                            Paid / Total
                          </Text>
                          <Text
                            style={styles.metricValue}
                            maxFontSizeMultiplier={2}
                          >
                            {paymentStatsQuery.data.paidCount} /{' '}
                            {paymentStatsQuery.data.totalTransactions}
                          </Text>
                        </View>
                        <View style={styles.metricCell}>
                          <Text
                            style={styles.metricLabel}
                            maxFontSizeMultiplier={2}
                          >
                            Outstanding ({paymentStatsQuery.data.outstandingCount}
                            )
                          </Text>
                          <Text
                            style={styles.metricValue}
                            maxFontSizeMultiplier={2}
                          >
                            {formatCurrency(
                              paymentStatsQuery.data.outstandingAmount,
                              paymentStatsQuery.data.revenueCurrency,
                            )}
                          </Text>
                        </View>
                        <View style={styles.metricCell}>
                          <Text
                            style={styles.metricLabel}
                            maxFontSizeMultiplier={2}
                          >
                            Paid Rate
                          </Text>
                          <Text
                            style={styles.metricValue}
                            maxFontSizeMultiplier={2}
                          >
                            {paymentStatsQuery.data.paidRate}%
                          </Text>
                        </View>
                      </View>

                      {paymentStatsQuery.data.averagePaymentAmount !== null ? (
                        <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                          Average payment:{' '}
                          {formatCurrency(
                            paymentStatsQuery.data.averagePaymentAmount,
                            paymentStatsQuery.data.revenueCurrency,
                          )}{' '}
                          · Pending: {paymentStatsQuery.data.pendingCount} ·
                          Failed: {paymentStatsQuery.data.failedCount}
                        </Text>
                      ) : null}

                      {paymentStatsQuery.data.timeseries.length > 0 ? (
                        <View style={styles.destBreakdown}>
                          <Text
                            style={styles.subHeading}
                            maxFontSizeMultiplier={2}
                          >
                            Period Breakdown
                          </Text>
                          {paymentStatsQuery.data.timeseries.map((pt) => (
                            <View key={pt.period} style={styles.kvRow}>
                              <Text
                                style={styles.itemSub}
                                maxFontSizeMultiplier={2}
                              >
                                {pt.period} ({pt.paidCount}/{pt.transactions})
                              </Text>
                              <Text
                                style={styles.kvValue}
                                maxFontSizeMultiplier={2}
                              >
                                {formatCurrency(
                                  pt.revenue,
                                  paymentStatsQuery.data?.revenueCurrency,
                                )}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </>
                  ) : null}
                </CardContent>
              </Card>

              {/* Fee Configuration */}
              <Card>
                <CardHeader style={styles.cardHeader}>
                  <View style={styles.rowBetween}>
                    <CardTitle>Application Fee Settings</CardTitle>
                    <StatusBadge
                      status={feeEnabled ? 'Active' : 'Inactive'}
                    />
                  </View>
                </CardHeader>
                <CardContent style={styles.list}>
                  {paymentSettingsQuery.isLoading ? (
                    <LoadingState label="Loading fee settings..." />
                  ) : (
                    <>
                      <View style={styles.kvRow}>
                        <Text style={styles.kvLabel} maxFontSizeMultiplier={2}>
                          Require Processing Fee
                        </Text>
                        <Switch
                          value={feeEnabled}
                          onValueChange={setDraftFeeEnabled}
                          trackColor={{
                            false: colors.input,
                            true: colors.accent,
                          }}
                          accessibilityRole="switch"
                          accessibilityLabel="Enable application processing fee"
                        />
                      </View>

                      <View style={styles.actionRow}>
                        <View style={styles.actionFlex}>
                          <FormField label="Amount (Major Units)" required>
                            <Input
                              value={feeAmount}
                              onChangeText={setDraftFeeAmount}
                              keyboardType="numeric"
                              placeholder="50000"
                              accessibilityLabel="Processing fee amount"
                            />
                          </FormField>
                        </View>
                        <View style={{ width: 96 }}>
                          <FormField label="Currency" required>
                            <Input
                              value={feeCurrency}
                              onChangeText={setDraftFeeCurrency}
                              autoCapitalize="characters"
                              placeholder="NGN"
                              accessibilityLabel="Fee currency"
                            />
                          </FormField>
                        </View>
                      </View>

                      <FormField label="Fee Description">
                        <Input
                          value={feeDescription}
                          onChangeText={setDraftFeeDescription}
                          placeholder="FESHIA Application Processing Fee"
                          accessibilityLabel="Fee description"
                        />
                      </FormField>

                      <Button
                        variant="primary"
                        fullWidth
                        style={styles.touchBtn}
                        loading={updatePaymentSettings.isPending}
                        disabled={updatePaymentSettings.isPending}
                        accessibilityRole="button"
                        accessibilityLabel="Save application fee settings"
                        onPress={() => void handleSavePaymentSettings()}
                      >
                        Save Fee Settings
                      </Button>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Payments List */}
              <Card>
                <CardHeader style={styles.cardHeader}>
                  <CardTitle>All Payments</CardTitle>
                </CardHeader>
                <CardContent style={styles.list}>
                  <View style={styles.searchWrap}>
                    <Search size={16} color={colors.mutedForeground} />
                    <Input
                      value={paymentSearch}
                      onChangeText={(text) => {
                        setPaymentSearch(text)
                        setPaymentPage(1)
                      }}
                      placeholder="Search reference, student, enquiry..."
                      accessibilityLabel="Search payments"
                      style={styles.searchInput}
                    />
                  </View>

                  <View style={styles.filterRow}>
                    {paymentStatusOptions.map((opt) => {
                      const selected = paymentStatusFilter === opt.key
                      return (
                        <Pressable
                          key={opt.key}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Filter payments by ${opt.label}`}
                          style={({ pressed }) => [
                            styles.filterChip,
                            selected && styles.filterChipActive,
                            pressed && styles.pressed,
                          ]}
                          onPress={() => {
                            setPaymentStatusFilter(opt.key)
                            setPaymentPage(1)
                          }}
                        >
                          <Text
                            style={[
                              styles.filterText,
                              selected && styles.filterTextActive,
                            ]}
                            maxFontSizeMultiplier={2}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      )
                    })}
                  </View>

                  {paymentsQuery.isLoading ? (
                    <LoadingState label="Loading payments..." />
                  ) : paymentsQuery.isError ? (
                    <EmptyState
                      title="Unable to load payments"
                      description={extract_message(
                        paymentsQuery.error,
                        'Could not retrieve payments.',
                      )}
                      action={
                        <Button
                          variant="accent"
                          size="sm"
                          style={styles.touchBtn}
                          accessibilityLabel="Retry loading payments"
                          onPress={() => void paymentsQuery.refetch()}
                        >
                          Retry
                        </Button>
                      }
                    />
                  ) : (paymentsQuery.data?.items.length ?? 0) === 0 ? (
                    <EmptyState
                      title="No payments found"
                      description="No transactions match your current search or status filter."
                    />
                  ) : (
                    <>
                      {paymentsQuery.data?.items.map((pay) => (
                        <Pressable
                          key={pay.id}
                          accessibilityRole="button"
                          accessibilityLabel={`View payment ${pay.reference} for ${pay.studentName ?? 'student'}`}
                          style={({ pressed }) => [
                            styles.box,
                            pressed && styles.pressed,
                          ]}
                          onPress={() => setSelectedPaymentId(pay.id)}
                        >
                          <View style={styles.rowBetween}>
                            <Text
                              style={styles.itemTitle}
                              maxFontSizeMultiplier={2}
                            >
                              {formatCurrency(pay.amount, pay.currency)}
                            </Text>
                            <StatusBadge status={pay.status} />
                          </View>
                          <Text
                            style={styles.logActor}
                            maxFontSizeMultiplier={2}
                          >
                            {pay.studentName ??
                              pay.student?.name ??
                              'Unknown Student'}{' '}
                            · {pay.reference}
                          </Text>
                          <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                            {pay.enquiryReference ?? 'No enquiry ref'} ·{' '}
                            {formatDateTime(pay.paidAt ?? pay.createdAt)}
                          </Text>
                        </Pressable>
                      ))}

                      {paymentsQuery.data &&
                      paymentsQuery.data.meta.totalPages > 1 ? (
                        <View style={styles.paginationRow}>
                          <Button
                            size="sm"
                            variant="outline"
                            style={styles.touchBtn}
                            disabled={paymentPage <= 1}
                            accessibilityLabel="Previous payments page"
                            onPress={() =>
                              setPaymentPage((p) => Math.max(1, p - 1))
                            }
                          >
                            Prev
                          </Button>
                          <Text
                            style={styles.itemSub}
                            maxFontSizeMultiplier={2}
                          >
                            Page {paymentsQuery.data.meta.page} of{' '}
                            {paymentsQuery.data.meta.totalPages}
                          </Text>
                          <Button
                            size="sm"
                            variant="outline"
                            style={styles.touchBtn}
                            disabled={
                              paymentPage >= paymentsQuery.data.meta.totalPages
                            }
                            accessibilityLabel="Next payments page"
                            onPress={() => setPaymentPage((p) => p + 1)}
                          >
                            Next
                          </Button>
                        </View>
                      ) : null}
                    </>
                  )}
                </CardContent>
              </Card>
            </View>
          ) : null}

          {/* =============================================================== */}
          {/* 4. UNIVERSITIES ADMIN                                           */}
          {/* =============================================================== */}
          {activeTab === 'universities' ? (
            <View style={styles.section}>
              <View style={styles.searchWrap}>
                <Search size={16} color={colors.mutedForeground} />
                <Input
                  value={uniSearch}
                  onChangeText={(t) => {
                    setUniSearch(t)
                    setUniPage(1)
                  }}
                  placeholder="Search universities by name or domain..."
                  accessibilityLabel="Search universities"
                  style={styles.searchInput}
                />
              </View>

              <View style={styles.actionRow}>
                <View style={styles.actionFlex}>
                  <SelectModal
                    title="Filter by Country"
                    value={uniCountry}
                    options={countryFilterOptions}
                    onValueChange={(val) => {
                      setUniCountry(val)
                      setUniPage(1)
                    }}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: uniFeaturedOnly }}
                  accessibilityLabel="Toggle featured universities only"
                  style={({ pressed }) => [
                    styles.filterChip,
                    uniFeaturedOnly && styles.filterChipActive,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    setUniFeaturedOnly((v) => !v)
                    setUniPage(1)
                  }}
                >
                  <Text
                    style={[
                      styles.filterText,
                      uniFeaturedOnly && styles.filterTextActive,
                    ]}
                    maxFontSizeMultiplier={2}
                  >
                    Featured Only
                  </Text>
                </Pressable>
              </View>

              {universitiesQuery.isLoading ? (
                <LoadingState label="Loading university directory..." />
              ) : universitiesQuery.isError ? (
                <EmptyState
                  title="Unable to load universities"
                  description={extract_message(
                    universitiesQuery.error,
                    'Could not retrieve university directory.',
                  )}
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading universities"
                      onPress={() => void universitiesQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : (universitiesQuery.data?.items.length ?? 0) === 0 ? (
                <EmptyState
                  title="No universities match"
                  description="Try clearing your search or country filter."
                />
              ) : (
                <View style={styles.list}>
                  {universitiesQuery.data?.items.map((uni) => (
                    <Card key={uni.id}>
                      <CardContent style={styles.cardBody}>
                        <View style={styles.rowBetween}>
                          <Text
                            style={styles.itemTitle}
                            maxFontSizeMultiplier={2}
                          >
                            {uni.name}
                          </Text>
                          {uni.isFeatured ? (
                            <Badge variant="secondary">Featured</Badge>
                          ) : null}
                        </View>
                        <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                          {uni.country}
                          {uni.stateProvince ? ` · ${uni.stateProvince}` : ''}
                          {uni.domain ? ` · ${uni.domain}` : ''}
                        </Text>
                        <Button
                          size="sm"
                          variant={uni.isFeatured ? 'outline' : 'accent'}
                          style={styles.touchBtn}
                          fullWidth
                          icon={
                            <Star
                              size={14}
                              color={
                                uni.isFeatured
                                  ? colors.foreground
                                  : colors.accentForeground
                              }
                            />
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`${
                            uni.isFeatured ? 'Unfeature' : 'Feature'
                          } ${uni.name}`}
                          onPress={() =>
                            void toggleFeatured
                              .mutateAsync({
                                universityId: uni.id,
                                isFeatured: !uni.isFeatured,
                              })
                              .catch((err) => {
                                Alert.alert(
                                  'Update Failed',
                                  extract_message(
                                    err,
                                    'Unable to update featured status.',
                                  ),
                                )
                              })
                          }
                        >
                          {uni.isFeatured
                            ? 'Remove Featured'
                            : 'Mark as Featured'}
                        </Button>
                      </CardContent>
                    </Card>
                  ))}

                  {universitiesQuery.data &&
                  universitiesQuery.data.meta.totalPages > 1 ? (
                    <View style={styles.paginationRow}>
                      <Button
                        size="sm"
                        variant="outline"
                        style={styles.touchBtn}
                        disabled={uniPage <= 1}
                        accessibilityLabel="Previous universities page"
                        onPress={() => setUniPage((p) => Math.max(1, p - 1))}
                      >
                        Prev
                      </Button>
                      <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                        Page {universitiesQuery.data.meta.page} of{' '}
                        {universitiesQuery.data.meta.totalPages}
                      </Text>
                      <Button
                        size="sm"
                        variant="outline"
                        style={styles.touchBtn}
                        disabled={
                          uniPage >= universitiesQuery.data.meta.totalPages
                        }
                        accessibilityLabel="Next universities page"
                        onPress={() => setUniPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </View>
                  ) : null}
                </View>
              )}
            </View>
          ) : null}

          {/* =============================================================== */}
          {/* 5. SYSTEM SETTINGS & MAINTENANCE                                */}
          {/* =============================================================== */}
          {activeTab === 'settings' ? (
            <View style={styles.section}>
              {settingsQuery.isLoading ? (
                <LoadingState label="Loading system settings..." />
              ) : settingsQuery.isError ? (
                <EmptyState
                  title="Unable to load system settings"
                  description={extract_message(
                    settingsQuery.error,
                    'Could not retrieve system configuration.',
                  )}
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading system settings"
                      onPress={() => void settingsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : (
                <>
                  <Card>
                    <CardHeader style={styles.cardHeader}>
                      <CardTitle>System Configuration</CardTitle>
                    </CardHeader>
                    <CardContent style={styles.list}>
                      <FormField
                        label="Invitation Token Expiry (Hours)"
                        required
                      >
                        <Input
                          value={expiryHoursInput}
                          onChangeText={setDraftExpiryHours}
                          keyboardType="numeric"
                          placeholder="72"
                          accessibilityLabel="Invitation token expiry hours"
                        />
                      </FormField>

                      <View style={styles.destBreakdown}>
                        <Text
                          style={styles.subHeading}
                          maxFontSizeMultiplier={2}
                        >
                          University Sync Countries
                        </Text>
                        <View style={styles.filterRow}>
                          {allSyncCountryChoices.map((country) => {
                            const selected =
                              syncCountriesInput.includes(country)
                            return (
                              <Pressable
                                key={country}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: selected }}
                                accessibilityLabel={`Sync country ${country}`}
                                style={({ pressed }) => [
                                  styles.filterChip,
                                  selected && styles.filterChipActive,
                                  pressed && styles.pressed,
                                ]}
                                onPress={() => toggleSyncCountry(country)}
                              >
                                <Text
                                  style={[
                                    styles.filterText,
                                    selected && styles.filterTextActive,
                                  ]}
                                  maxFontSizeMultiplier={2}
                                >
                                  {country}
                                </Text>
                              </Pressable>
                            )
                          })}
                        </View>
                      </View>

                      <Button
                        variant="primary"
                        fullWidth
                        style={styles.touchBtn}
                        loading={updateSettings.isPending}
                        disabled={updateSettings.isPending}
                        accessibilityRole="button"
                        accessibilityLabel="Save system settings"
                        onPress={() => void handleSaveSettings()}
                      >
                        Save Settings
                      </Button>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader style={styles.cardHeader}>
                      <CardTitle>Directory Sync & AI Indexing</CardTitle>
                    </CardHeader>
                    <CardContent style={styles.list}>
                      <Button
                        variant="accent"
                        fullWidth
                        style={styles.touchBtn}
                        icon={
                          <RefreshCw size={15} color={colors.accentForeground} />
                        }
                        loading={syncMutation.isPending}
                        disabled={syncMutation.isPending}
                        accessibilityRole="button"
                        accessibilityLabel="Trigger university directory sync"
                        onPress={() => void handleManualSync()}
                      >
                        Sync University Directory
                      </Button>

                      <View style={styles.kvDivider} />

                      <View style={styles.kvRow}>
                        <Text style={styles.kvLabel} maxFontSizeMultiplier={2}>
                          Force Full Embedding Reindex
                        </Text>
                        <Switch
                          value={forceReindex}
                          onValueChange={setForceReindex}
                          trackColor={{
                            false: colors.input,
                            true: colors.accent,
                          }}
                          accessibilityRole="switch"
                          accessibilityLabel="Force full embedding reindex"
                        />
                      </View>

                      <Button
                        variant="outline"
                        fullWidth
                        style={styles.touchBtn}
                        icon={<Sparkles size={15} color={colors.foreground} />}
                        loading={reindexMutation.isPending}
                        disabled={reindexMutation.isPending}
                        accessibilityRole="button"
                        accessibilityLabel="Reindex AI search embeddings"
                        onPress={() => void handleReindexEmbeddings()}
                      >
                        Reindex AI Search Embeddings
                      </Button>
                    </CardContent>
                  </Card>
                </>
              )}
            </View>
          ) : null}

          {/* =============================================================== */}
          {/* 6. AUDIT LOGS                                                   */}
          {/* =============================================================== */}
          {activeTab === 'audit' ? (
            <View style={styles.section}>
              <View style={styles.searchWrap}>
                <Search size={16} color={colors.mutedForeground} />
                <Input
                  value={auditSearch}
                  onChangeText={(t) => {
                    setAuditSearch(t)
                    setAuditPage(1)
                  }}
                  placeholder="Search actor, action, entity..."
                  accessibilityLabel="Search audit logs"
                  style={styles.searchInput}
                />
              </View>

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
                      onPress={() => {
                        setAuditRoleFilter(opt.key)
                        setAuditPage(1)
                      }}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          selected && styles.filterTextActive,
                        ]}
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
                  description={extract_message(
                    logsQuery.error,
                    'We could not retrieve system audit records.',
                  )}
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
              ) : (logsQuery.data?.items.length ?? 0) === 0 ? (
                <EmptyState
                  title="No audit events recorded"
                  description="No governance or operational actions match the selected filters."
                  action={
                    auditRoleFilter !== 'ALL' || auditSearch ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={styles.touchBtn}
                        accessibilityLabel="Reset audit log filters"
                        onPress={() => {
                          setAuditRoleFilter('ALL')
                          setAuditSearch('')
                          setAuditPage(1)
                        }}
                      >
                        Reset Filters
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <View style={styles.list}>
                  {logsQuery.data?.items.map((log) => {
                    const metaEntries = Object.entries(log.metadata ?? {})
                    return (
                      <Card key={log.id}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.rowBetween}>
                            <Badge variant="outline">{log.action}</Badge>
                            <Text
                              style={styles.itemSub}
                              maxFontSizeMultiplier={2}
                            >
                              {formatDateTime(log.createdAt)}
                            </Text>
                          </View>

                          <Text
                            style={styles.logActor}
                            maxFontSizeMultiplier={2}
                          >
                            {log.actorName} ({formatRoleLabel(log.actorRole)}) →{' '}
                            {log.entityType} {log.entityId}
                          </Text>

                          {metaEntries.length > 0 ? (
                            <View style={styles.metaRow}>
                              {metaEntries.map(([k, v]) => (
                                <View key={k} style={styles.metaChip}>
                                  <Text
                                    style={styles.metaText}
                                    maxFontSizeMultiplier={2}
                                  >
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

                  {logsQuery.data && logsQuery.data.meta.totalPages > 1 ? (
                    <View style={styles.paginationRow}>
                      <Button
                        size="sm"
                        variant="outline"
                        style={styles.touchBtn}
                        disabled={auditPage <= 1}
                        accessibilityLabel="Previous audit logs page"
                        onPress={() => setAuditPage((p) => Math.max(1, p - 1))}
                      >
                        Prev
                      </Button>
                      <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                        Page {logsQuery.data.meta.page} of{' '}
                        {logsQuery.data.meta.totalPages}
                      </Text>
                      <Button
                        size="sm"
                        variant="outline"
                        style={styles.touchBtn}
                        disabled={auditPage >= logsQuery.data.meta.totalPages}
                        accessibilityLabel="Next audit logs page"
                        onPress={() => setAuditPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </View>
                  ) : null}
                </View>
              )}
            </View>
          ) : null}
        </ScrollView>

        {/* ================================================================= */}
        {/* CREATE / EDIT USER MODAL                                          */}
        {/* ================================================================= */}
        <Modal
          visible={userModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setUserModalOpen(false)}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setUserModalOpen(false)}
          >
            <Pressable
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, 20) },
              ]}
              onPress={() => {}}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} maxFontSizeMultiplier={2}>
                  {editingUser ? 'Edit User Account' : 'Create User Account'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close user modal"
                  style={styles.closeIconBtn}
                  onPress={() => setUserModalOpen(false)}
                >
                  <X size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>

              <ScrollView contentContainerStyle={styles.modalBody}>
                {userFormError ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorText} maxFontSizeMultiplier={2}>
                      {userFormError}
                    </Text>
                  </View>
                ) : null}

                <FormField label="Full Name" required>
                  <Input
                    value={userFormName}
                    onChangeText={setUserFormName}
                    placeholder="e.g. Chidi Nwosu"
                    accessibilityLabel="User full name"
                  />
                </FormField>

                {!editingUser ? (
                  <FormField label="Email Address" required>
                    <Input
                      value={userFormEmail}
                      onChangeText={setUserFormEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      placeholder="user@feshia.com"
                      accessibilityLabel="User email address"
                    />
                  </FormField>
                ) : null}

                <FormField label="Phone Number">
                  <Input
                    value={userFormPhone}
                    onChangeText={setUserFormPhone}
                    keyboardType="phone-pad"
                    placeholder="+234 800 000 0000"
                    accessibilityLabel="User phone number"
                  />
                </FormField>

                {!editingUser ? (
                  <FormField label="Temporary Password" required>
                    <Input
                      value={userFormPassword}
                      onChangeText={setUserFormPassword}
                      secureTextEntry
                      placeholder="Minimum 6 characters"
                      accessibilityLabel="Temporary password"
                    />
                  </FormField>
                ) : null}

                <FormField label="Role" required>
                  <SelectModal
                    title="Select User Role"
                    value={userFormRole}
                    options={ROLE_OPTIONS}
                    onValueChange={(val) => setUserFormRole(val as UserRole)}
                  />
                </FormField>

                <Button
                  variant="accent"
                  fullWidth
                  style={styles.touchBtn}
                  loading={createUser.isPending || updateUser.isPending}
                  disabled={createUser.isPending || updateUser.isPending}
                  accessibilityRole="button"
                  accessibilityLabel={
                    editingUser ? 'Save user changes' : 'Create user account'
                  }
                  onPress={() => void handleSaveUser()}
                >
                  {editingUser ? 'Save Changes' : 'Create User'}
                </Button>
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

        {/* ================================================================= */}
        {/* PAYMENT DETAIL MODAL                                              */}
        {/* ================================================================= */}
        <Modal
          visible={Boolean(selectedPaymentId)}
          transparent
          animationType="slide"
          onRequestClose={() => setSelectedPaymentId(null)}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setSelectedPaymentId(null)}
          >
            <Pressable
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, 20) },
              ]}
              onPress={() => {}}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} maxFontSizeMultiplier={2}>
                  Payment Detail
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close payment detail"
                  style={styles.closeIconBtn}
                  onPress={() => setSelectedPaymentId(null)}
                >
                  <X size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>

              <ScrollView contentContainerStyle={styles.modalBody}>
                {paymentDetailQuery.isLoading ? (
                  <LoadingState label="Loading payment detail..." />
                ) : paymentDetailQuery.isError ? (
                  <EmptyState
                    title="Unable to load payment detail"
                    description={extract_message(
                      paymentDetailQuery.error,
                      'Could not retrieve payment record.',
                    )}
                  />
                ) : paymentDetailQuery.data ? (
                  <>
                    <View style={styles.rowBetween}>
                      <Text
                        style={styles.metricValue}
                        maxFontSizeMultiplier={2}
                      >
                        {formatCurrency(
                          paymentDetailQuery.data.amount,
                          paymentDetailQuery.data.currency,
                        )}
                      </Text>
                      <StatusBadge status={paymentDetailQuery.data.status} />
                    </View>

                    <View style={styles.box}>
                      <Text style={styles.kvLabel} maxFontSizeMultiplier={2}>
                        Reference: {paymentDetailQuery.data.reference}
                      </Text>
                      <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                        Student:{' '}
                        {paymentDetailQuery.data.studentName ??
                          paymentDetailQuery.data.student?.name ??
                          'Unavailable'}
                      </Text>
                      <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                        Email:{' '}
                        {paymentDetailQuery.data.studentEmail ??
                          paymentDetailQuery.data.student?.email ??
                          'Unavailable'}
                      </Text>
                      {paymentDetailQuery.data.enquiryReference ? (
                        <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                          Enquiry: {paymentDetailQuery.data.enquiryReference}
                        </Text>
                      ) : null}
                      {paymentDetailQuery.data.channel ? (
                        <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                          Channel: {paymentDetailQuery.data.channel}
                        </Text>
                      ) : null}
                      {paymentDetailQuery.data.gatewayResponse ? (
                        <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                          Gateway: {paymentDetailQuery.data.gatewayResponse}
                        </Text>
                      ) : null}
                      <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                        Created:{' '}
                        {formatDateTime(paymentDetailQuery.data.createdAt)}
                      </Text>
                      {paymentDetailQuery.data.paidAt ? (
                        <Text style={styles.itemSub} maxFontSizeMultiplier={2}>
                          Paid: {formatDateTime(paymentDetailQuery.data.paidAt)}
                        </Text>
                      ) : null}
                    </View>

                    {paymentDetailQuery.data.customMessage ? (
                      <FormField label="Advisor Note">
                        <TextArea
                          value={paymentDetailQuery.data.customMessage}
                          editable={false}
                        />
                      </FormField>
                    ) : null}

                    <Button
                      variant="accent"
                      fullWidth
                      style={styles.touchBtn}
                      icon={
                        <Download size={16} color={colors.accentForeground} />
                      }
                      loading={downloadReceipt.isPending}
                      disabled={downloadReceipt.isPending}
                      accessibilityRole="button"
                      accessibilityLabel="Download payment receipt"
                      onPress={() =>
                        void handleDownloadReceipt(
                          paymentDetailQuery.data!.id,
                          paymentDetailQuery.data!.reference,
                        )
                      }
                    >
                      Download Receipt
                    </Button>
                  </>
                ) : (
                  <EmptyState
                    title="Payment not found"
                    description="The selected payment record could not be located."
                  />
                )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingTop: 12, paddingBottom: 40, gap: 16 },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    minWidth: 88,
    minHeight: MIN_TAP,
    paddingHorizontal: 12,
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
    gap: 8,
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
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  actionFlex: {
    flex: 1,
    minWidth: 110,
  },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.md,
    paddingHorizontal: 10,
    minHeight: MIN_TAP,
  },
  searchInput: {
    flex: 1,
    borderWidth: 0,
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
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
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 20, 25, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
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
  closeIconBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: 20,
    gap: 14,
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: radii.md,
    padding: 12,
  },
  errorText: {
    fontSize: 12.5,
    color: colors.destructive,
    fontWeight: '600',
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  pressed: {
    opacity: 0.85,
  },
})
