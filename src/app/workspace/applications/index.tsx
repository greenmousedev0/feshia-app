import { useState } from 'react'
import { useRouter } from 'expo-router'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react-native'
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useAcceptHandover,
  useApplicationsList,
  useApplicationsStats,
} from '@/api/applicationsApi'
import { extract_message } from '@/api/client'
import type { ApplicationProcessingStatus } from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const WORKFLOW_STAGE_ORDER: ApplicationProcessingStatus[] = [
  'Handover Accepted',
  'Initial Consultation',
  'Documents Requested',
  'Documents Received',
  'Application Preparation',
  'Application Submitted',
  'Awaiting University Decision',
  'Offer Received',
  'Additional Requirements Pending',
  'Visa Guidance',
  'Admission Completed',
]

const STAGE_FILTERS: { label: string; value: string }[] = [
  { label: 'All Stages', value: 'ALL' },
  ...WORKFLOW_STAGE_ORDER.map((s) => ({ label: s, value: s })),
  { label: 'Not Proceeding', value: 'Not Proceeding' },
  { label: 'Closed', value: 'Closed' },
]

function getStageProgress(status: ApplicationProcessingStatus): {
  label: string
  ratio: number
  isOutcome: boolean
  isComplete: boolean
} {
  const idx = WORKFLOW_STAGE_ORDER.indexOf(status)
  if (idx >= 0) {
    return {
      label: `Stage ${idx + 1} of ${WORKFLOW_STAGE_ORDER.length}`,
      ratio: (idx + 1) / WORKFLOW_STAGE_ORDER.length,
      isOutcome: false,
      isComplete: idx === WORKFLOW_STAGE_ORDER.length - 1,
    }
  }
  return {
    label: `Outcome · ${status}`,
    ratio: 1,
    isOutcome: true,
    isComplete: false,
  }
}

export default function ApplicationsDashboardScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState('ALL')
  const [page, setPage] = useState(1)
  const statsQuery = useApplicationsStats()
  const listQuery = useApplicationsList({
    search,
    status: stageFilter,
    page,
    limit: 20,
  })
  const acceptMutation = useAcceptHandover()

  const hasFilters = search.trim().length > 0 || stageFilter !== 'ALL'
  const pendingTransfers = listQuery.data?.pendingTransfers ?? []
  const records = listQuery.data?.records ?? []
  const meta = listQuery.data?.meta

  const handleSearchChange = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const handleStageFilterChange = (value: string) => {
    setStageFilter(value)
    setPage(1)
  }

  const resetFilters = () => {
    setSearch('')
    setStageFilter('ALL')
    setPage(1)
  }

  return (
    <RoleGuard allowedRoles={['APPLICATION_ADMIN', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching}
              onRefresh={() => {
                listQuery.refetch()
                statsQuery.refetch()
              }}
              tintColor={colors.accent}
            />
          }
        >
          <ScreenHeader
            title="Admissions Workspace"
            description="Accept pending handovers and track off-platform university application stages."
            showBack
          />

          {statsQuery.data ? (
            <View style={styles.summaryStrip}>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.pendingHandovers}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Pending Handovers
                </Text>
              </View>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.activeProcessing}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Active Processing
                </Text>
              </View>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.acceptedHandovers}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Accepted
                </Text>
              </View>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.completed}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Completed
                </Text>
              </View>
            </View>
          ) : null}

          <View style={styles.filterBlock}>
            <View style={styles.searchBar}>
              <Search size={17} color={colors.mutedForeground} />
              <TextInput
                value={search}
                onChangeText={handleSearchChange}
                returnKeyType="search"
                placeholder="Search student, reference, or university..."
                placeholderTextColor={colors.mutedForeground}
                accessibilityLabel="Search applications by student, reference, or university"
                maxFontSizeMultiplier={2}
                style={styles.searchInput}
                clearButtonMode="never"
              />
              {search.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={() => handleSearchChange('')}
                  style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
                  hitSlop={4}
                >
                  <X size={16} color={colors.mutedForeground} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRail}
            >
              {STAGE_FILTERS.map((opt) => {
                const active = stageFilter === opt.value
                return (
                  <Pressable
                    key={opt.value}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter applications by ${opt.label}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => handleStageFilterChange(opt.value)}
                    style={({ pressed }) => [
                      styles.filterChip,
                      active && styles.filterChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={2}
                      style={[styles.filterChipText, active && styles.filterChipTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>
          </View>

          {listQuery.isLoading ? (
            <LoadingState label="Loading applications..." />
          ) : listQuery.isError ? (
            <EmptyState
              title="Unable to Load Applications"
              description={extract_message(
                listQuery.error,
                'Could not retrieve handovers and application records. Try again.',
              )}
              action={
                <Button
                  size="sm"
                  variant="accent"
                  fullWidth
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading applications"
                  onPress={() => {
                    listQuery.refetch()
                    statsQuery.refetch()
                  }}
                >
                  Retry
                </Button>
              }
            />
          ) : (
            <>
              {pendingTransfers.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Pending Handovers ({pendingTransfers.length})</CardTitle>
                  </CardHeader>
                  <CardContent style={styles.list}>
                    {pendingTransfers.map(({ transfer, enquiry }) => {
                      const isAcceptingThis =
                        acceptMutation.isPending &&
                        acceptMutation.variables?.transferId === transfer.id
                      return (
                        <View key={transfer.id} style={styles.handoverBox}>
                          <View style={styles.topRow}>
                            <Badge variant="warning">{enquiry.referenceNumber}</Badge>
                            <Text maxFontSizeMultiplier={2} style={styles.fromText}>
                              From {transfer.fromRepName} · {formatDate(transfer.createdAt)}
                            </Text>
                          </View>
                          <Text maxFontSizeMultiplier={2} style={styles.name}>
                            {enquiry.fullName}
                          </Text>
                          <Text maxFontSizeMultiplier={2} style={styles.sub}>
                            {enquiry.universityName ?? enquiry.destinationCountry} · {enquiry.programmeInterest}
                          </Text>
                          {transfer.handoverNotes ? (
                            <Text maxFontSizeMultiplier={2} style={styles.notes}>
                              {transfer.handoverNotes}
                            </Text>
                          ) : null}
                          <Button
                            size="sm"
                            variant="accent"
                            fullWidth
                            style={styles.touchBtn}
                            loading={isAcceptingThis}
                            disabled={acceptMutation.isPending}
                            accessibilityLabel={`Accept ownership for ${enquiry.fullName}`}
                            onPress={async () => {
                              try {
                                await acceptMutation.mutateAsync({
                                  transferId: transfer.id,
                                  adminId: user?.id,
                                  adminName: user?.name,
                                })
                                Alert.alert('Accepted', `Ownership accepted for ${enquiry.fullName}.`)
                              } catch (err) {
                                Alert.alert(
                                  'Error',
                                  extract_message(err, 'Unable to accept handover'),
                                )
                              }
                            }}
                          >
                            Accept Ownership
                          </Button>
                        </View>
                      )
                    })}
                  </CardContent>
                </Card>
              ) : null}

              <Card>
                <CardHeader>
                  <CardTitle>
                    Active Application Records ({meta?.total ?? records.length})
                  </CardTitle>
                </CardHeader>
                <CardContent style={styles.list}>
                  {records.length === 0 ? (
                    <View style={styles.emptyRecords}>
                      <Text maxFontSizeMultiplier={2} style={styles.emptyTitle}>
                        No Matching Applications
                      </Text>
                      <Text maxFontSizeMultiplier={2} style={styles.emptyDesc}>
                        {hasFilters
                          ? 'No application records match your current search or stage filter.'
                          : 'Accepted prospect handovers will appear here for 13-stage processing.'}
                      </Text>
                      {hasFilters ? (
                        <Button
                          size="sm"
                          variant="outline"
                          fullWidth
                          style={styles.touchBtn}
                          accessibilityLabel="Reset application filters"
                          onPress={resetFilters}
                        >
                          Reset Filters
                        </Button>
                      ) : null}
                    </View>
                  ) : (
                    <>
                      {records.map(({ application, enquiry }) => {
                        const progress = getStageProgress(application.processingStatus)
                        return (
                          <Pressable
                            key={application.id}
                            accessibilityRole="button"
                            accessibilityLabel={`Open application for ${enquiry.fullName}, ${enquiry.referenceNumber}, stage ${application.processingStatus}`}
                            style={({ pressed }) => [styles.recordBox, pressed && styles.pressed]}
                            onPress={() => router.push(`/workspace/applications/${application.id}`)}
                          >
                            <View style={styles.topRow}>
                              <View style={styles.topBadges}>
                                <Badge variant="outline">{enquiry.referenceNumber}</Badge>
                                <StatusBadge status={application.processingStatus} />
                              </View>
                              <ChevronRight size={16} color={colors.mutedForeground} />
                            </View>

                            <View style={styles.identityBlock}>
                              <Text maxFontSizeMultiplier={2} style={styles.name}>
                                {enquiry.fullName}
                              </Text>
                              <Text maxFontSizeMultiplier={2} style={styles.sub}>
                                {enquiry.universityName ?? enquiry.destinationCountry} · {enquiry.programmeInterest}
                              </Text>
                            </View>

                            <View style={styles.progressWrap}>
                              <View style={styles.progressMeta}>
                                <Text maxFontSizeMultiplier={2} style={styles.stageLabel}>
                                  {progress.label}
                                </Text>
                                <Text maxFontSizeMultiplier={2} style={styles.updatedText}>
                                  Updated {formatDate(application.updatedAt)}
                                </Text>
                              </View>
                              <View style={styles.progressTrack}>
                                <View
                                  style={[
                                    styles.progressFill,
                                    {
                                      width: `${Math.round(progress.ratio * 100)}%`,
                                      backgroundColor: progress.isComplete
                                        ? colors.success
                                        : progress.isOutcome
                                          ? colors.mutedForeground
                                          : colors.accent,
                                    },
                                  ]}
                                />
                              </View>
                            </View>
                          </Pressable>
                        )
                      })}

                      {meta && meta.totalPages > 1 ? (
                        <View style={styles.paginationRow}>
                          <Button
                            size="sm"
                            variant="outline"
                            style={styles.pageBtn}
                            icon={<ChevronLeft size={15} color={colors.foreground} />}
                            disabled={page <= 1 || listQuery.isFetching}
                            accessibilityLabel="Previous applications page"
                            onPress={() => setPage((p) => Math.max(1, p - 1))}
                          >
                            Previous
                          </Button>
                          <Text maxFontSizeMultiplier={2} style={styles.pageLabel}>
                            Page {meta.page} of {meta.totalPages}
                          </Text>
                          <Button
                            size="sm"
                            variant="outline"
                            style={styles.pageBtn}
                            icon={<ChevronRight size={15} color={colors.foreground} />}
                            disabled={page >= meta.totalPages || listQuery.isFetching}
                            accessibilityLabel="Next applications page"
                            onPress={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                          >
                            Next
                          </Button>
                        </View>
                      ) : null}
                    </>
                  )}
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
  container: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 36, gap: 14 },
  summaryStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryTile: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.foreground,
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  filterBlock: { gap: 10 },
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
    borderRadius: radii.full,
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
  list: { gap: 10 },
  handoverBox: {
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.warningBg,
    borderRadius: radii.lg,
    padding: 12,
    gap: 8,
  },
  recordBox: {
    minHeight: MIN_TAP,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    borderRadius: radii.lg,
    padding: 12,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  topBadges: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  fromText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.warning,
  },
  identityBlock: { gap: 3 },
  name: { fontSize: 15.5, fontWeight: '700', color: colors.foreground, lineHeight: 21 },
  sub: { fontSize: 13, lineHeight: 18, color: colors.mutedForeground },
  notes: { fontSize: 13, lineHeight: 18.5, color: colors.foreground },
  progressWrap: {
    gap: 5,
    marginTop: 2,
  },
  progressMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  stageLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.foreground,
  },
  updatedText: {
    fontSize: 11.5,
    color: colors.mutedForeground,
  },
  progressTrack: {
    height: 5,
    borderRadius: radii.full,
    backgroundColor: colors.muted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.full,
  },
  emptyRecords: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    padding: 16,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  emptyDesc: {
    fontSize: 13,
    lineHeight: 18.5,
    color: colors.mutedForeground,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 6,
  },
  pageBtn: {
    minHeight: MIN_TAP,
    minWidth: 96,
  },
  pageLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
    fontVariant: ['tabular-nums'],
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  pressed: {
    opacity: 0.85,
  },
})
