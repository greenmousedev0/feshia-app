import { useState } from 'react'
import { useRouter } from 'expo-router'
import { CalendarDays, ChevronLeft, ChevronRight, Search, UserCheck, X } from 'lucide-react-native'
import {
  FlatList,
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
import { extract_message } from '@/api/client'
import { useCrmLeads, useCrmStats } from '@/api/crmApi'
import type { EnquirySource } from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const STATUS_OPTIONS = [
  { label: 'All', value: 'ALL' },
  { label: 'New Lead', value: 'NEW' },
  { label: 'Contacted', value: 'CONTACTED' },
  { label: 'Follow-up', value: 'FOLLOW_UP' },
  { label: 'Qualified', value: 'QUALIFIED' },
  { label: 'Transferred', value: 'TRANSFERRED' },
  { label: 'Not Interested', value: 'UNQUALIFIED' },
  { label: 'Closed', value: 'CLOSED' },
]

const SOURCE_OPTIONS = [
  { label: 'All Sources', value: 'ALL' },
  { label: 'University', value: 'UNIVERSITY_KNOW_MORE' },
  { label: 'Consultant', value: 'TALK_TO_CONSULTANT' },
  { label: 'AI Search', value: 'AI_SEARCH' },
  { label: 'AI Chatbot', value: 'AI_CHATBOT' },
  { label: 'Contact Us', value: 'CONTACT_US' },
  { label: 'Destination', value: 'DESTINATION_PAGE' },
]

function formatSourceLabel(source: EnquirySource | string): string {
  switch (source) {
    case 'UNIVERSITY_KNOW_MORE':
    case 'UNIVERSITY_PAGE':
      return 'University'
    case 'TALK_TO_CONSULTANT':
      return 'Consultant'
    case 'AI_SEARCH':
      return 'AI Search'
    case 'AI_CHATBOT':
      return 'AI Chatbot'
    case 'CONTACT_US':
      return 'Contact Us'
    case 'WEBSITE':
      return 'Website'
    case 'DESTINATION_PAGE':
      return 'Destination'
    default:
      return source.replace(/_/g, ' ')
  }
}

export default function CrmDashboardScreen() {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('ALL')
  const [source, setSource] = useState('ALL')
  const [page, setPage] = useState(1)

  const statsQuery = useCrmStats()
  const leadsQuery = useCrmLeads({ search, status, source, page, limit: 20 })

  const hasFilters = search.trim().length > 0 || status !== 'ALL' || source !== 'ALL'
  const leads = leadsQuery.data?.items ?? []
  const meta = leadsQuery.data?.meta

  const resetFilters = () => {
    setSearch('')
    setStatus('ALL')
    setSource('ALL')
    setPage(1)
  }

  return (
    <RoleGuard allowedRoles={['CUSTOMER_REP', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.container}>
          <ScreenHeader
            title="Leads & Enquiries"
            description="Qualify leads, send registration links, and transfer qualified prospects."
            showBack
          />

          <Button
            size="sm"
            variant="outline"
            fullWidth
            style={styles.touchBtn}
            icon={<CalendarDays size={16} color={colors.foreground} />}
            accessibilityLabel="Manage CRM appointments and availability"
            onPress={() => router.push('/workspace/crm/appointments')}
          >
            Appointments & Availability
          </Button>

          {statsQuery.data ? (
            <View style={styles.summaryStrip}>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.total}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Total
                </Text>
              </View>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.newLeads}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  New
                </Text>
              </View>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.contacted}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Contacted
                </Text>
              </View>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.qualified}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Qualified
                </Text>
              </View>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.transferred}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Transferred
                </Text>
              </View>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.registered}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Registered
                </Text>
              </View>
            </View>
          ) : null}

          <View style={styles.filterBlock}>
            <View style={styles.searchBar}>
              <Search size={17} color={colors.mutedForeground} />
              <TextInput
                value={search}
                onChangeText={(text) => {
                  setSearch(text)
                  setPage(1)
                }}
                returnKeyType="search"
                placeholder="Search name, email, phone, reference..."
                placeholderTextColor={colors.mutedForeground}
                accessibilityLabel="Search leads by name, email, phone, or reference"
                maxFontSizeMultiplier={2}
                style={styles.searchInput}
                clearButtonMode="never"
              />
              {search.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={() => {
                    setSearch('')
                    setPage(1)
                  }}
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
              {STATUS_OPTIONS.map((opt) => {
                const active = status === opt.value
                return (
                  <Pressable
                    key={opt.value}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter by status ${opt.label}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setStatus(opt.value)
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
                      style={[styles.filterChipText, active && styles.filterChipTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRail}
            >
              {SOURCE_OPTIONS.map((opt) => {
                const active = source === opt.value
                return (
                  <Pressable
                    key={opt.value}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter by source ${opt.label}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setSource(opt.value)
                      setPage(1)
                    }}
                    style={({ pressed }) => [
                      styles.sourceChip,
                      active && styles.sourceChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={2}
                      style={[styles.sourceChipText, active && styles.sourceChipTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>

            {!leadsQuery.isLoading && !leadsQuery.isError ? (
              <View style={styles.resultsBar}>
                <Text maxFontSizeMultiplier={2} style={styles.resultsText}>
                  {meta?.total ?? leads.length}{' '}
                  {(meta?.total ?? leads.length) === 1 ? 'lead' : 'leads'}
                  {meta && meta.totalPages > 1
                    ? ` · Page ${meta.page} of ${meta.totalPages}`
                    : ''}
                  {hasFilters ? ' matching filters' : ''}
                </Text>
                {hasFilters ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Reset lead filters"
                    onPress={resetFilters}
                    style={({ pressed }) => [styles.resetLink, pressed && styles.pressed]}
                  >
                    <Text maxFontSizeMultiplier={2} style={styles.resetLinkText}>
                      Reset filters
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>

          {leadsQuery.isLoading ? (
            <LoadingState label="Loading CRM queue..." />
          ) : leadsQuery.isError ? (
            <View style={styles.stateWrap}>
              <EmptyState
                title="Unable to Load Leads"
                description={extract_message(
                  leadsQuery.error,
                  'Could not retrieve the CRM queue. Check your connection and try again.',
                )}
                action={
                  <Button
                    size="sm"
                    variant="accent"
                    fullWidth
                    style={styles.touchBtn}
                    accessibilityLabel="Retry loading CRM leads"
                    onPress={() => {
                      leadsQuery.refetch()
                      statsQuery.refetch()
                    }}
                  >
                    Retry
                  </Button>
                }
              />
            </View>
          ) : (
            <FlatList
              data={leads}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              refreshControl={
                <RefreshControl
                  refreshing={leadsQuery.isRefetching}
                  onRefresh={() => {
                    leadsQuery.refetch()
                    statsQuery.refetch()
                  }}
                  tintColor={colors.accent}
                />
              }
              ListEmptyComponent={
                <EmptyState
                  title="No Matching Leads"
                  description={
                    hasFilters
                      ? 'No enquiries match your current search or filter selection.'
                      : 'Incoming student enquiries will appear here for qualification.'
                  }
                  action={
                    hasFilters ? (
                      <Button
                        size="sm"
                        variant="outline"
                        fullWidth
                        style={styles.touchBtn}
                        accessibilityLabel="Clear filters"
                        onPress={resetFilters}
                      >
                        Reset Filters
                      </Button>
                    ) : undefined
                  }
                />
              }
              ListFooterComponent={
                meta && meta.totalPages > 1 ? (
                  <View style={styles.paginationRow}>
                    <Button
                      size="sm"
                      variant="outline"
                      style={styles.pageBtn}
                      disabled={page <= 1}
                      icon={<ChevronLeft size={16} color={colors.foreground} />}
                      accessibilityLabel="Previous leads page"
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
                      style={styles.pageBtn}
                      disabled={page >= meta.totalPages}
                      icon={<ChevronRight size={16} color={colors.foreground} />}
                      accessibilityLabel="Next leads page"
                      onPress={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </View>
                ) : undefined
              }
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open lead ${item.fullName}, ${item.referenceNumber}, status ${item.leadStatus}`}
                  onPress={() => router.push(`/workspace/crm/${item.id}`)}
                  style={({ pressed }) => [styles.leadPressable, pressed && styles.pressed]}
                >
                  <Card>
                    <CardContent style={styles.cardBody}>
                      <View style={styles.topRow}>
                        <View style={styles.topBadges}>
                          <Badge variant="outline">{item.referenceNumber}</Badge>
                          <StatusBadge status={item.leadStatus} />
                        </View>
                        <ChevronRight size={16} color={colors.mutedForeground} />
                      </View>

                      <View style={styles.identityBlock}>
                        <Text maxFontSizeMultiplier={2} style={styles.leadName}>
                          {item.fullName}
                        </Text>
                        <Text maxFontSizeMultiplier={2} style={styles.leadMeta}>
                          {item.universityName ?? item.destinationCountry} · {item.programmeInterest}
                        </Text>
                      </View>

                      <View style={styles.assigneeRow}>
                        <UserCheck size={13} color={colors.mutedForeground} />
                        <Text maxFontSizeMultiplier={2} style={styles.assigneeText}>
                          {item.assignedRepName ?? 'Unassigned'}
                        </Text>
                      </View>

                      <View style={styles.bottomRow}>
                        <StatusBadge status={item.registrationStatus} />
                        <Text maxFontSizeMultiplier={2} style={styles.sourceText}>
                          {formatSourceLabel(item.source)} · {formatDate(item.createdAt)}
                        </Text>
                      </View>
                    </CardContent>
                  </Card>
                </Pressable>
              )}
            />
          )}
        </View>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  summaryStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryTile: {
    flexBasis: '31%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  summaryValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.foreground,
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  filterBlock: { gap: 8 },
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
  sourceChip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.muted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  sourceChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  sourceChipTextActive: {
    color: colors.primaryForeground,
    fontWeight: '700',
  },
  resultsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultsText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  resetLink: {
    minHeight: MIN_TAP,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  resetLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.accent,
  },
  stateWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  list: {
    gap: 10,
    paddingBottom: 32,
  },
  leadPressable: {
    minHeight: MIN_TAP,
  },
  cardBody: {
    paddingTop: 14,
    paddingBottom: 14,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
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
  identityBlock: {
    gap: 3,
  },
  leadName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.foreground,
    lineHeight: 22,
  },
  leadMeta: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  assigneeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  assigneeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  bottomRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  sourceText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 6,
  },
  pageBtn: {
    minHeight: MIN_TAP,
  },
  pageInfo: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  pressed: {
    opacity: 0.85,
  },
})
