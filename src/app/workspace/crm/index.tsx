import { useState } from 'react'
import { useRouter } from 'expo-router'
import { ChevronRight, Search, X } from 'lucide-react-native'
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
  { label: 'New Lead', value: 'New Lead' },
  { label: 'Contact Attempted', value: 'Contact Attempted' },
  { label: 'Contacted', value: 'Contacted' },
  { label: 'Qualified', value: 'Qualified' },
  { label: 'Transferred', value: 'Transferred to Application Admin' },
]

function formatSourceLabel(source: EnquirySource): string {
  switch (source) {
    case 'UNIVERSITY_KNOW_MORE':
      return 'University'
    case 'TALK_TO_CONSULTANT':
      return 'Consultant'
    case 'AI_SEARCH':
      return 'AI Search'
    case 'AI_CHATBOT':
      return 'AI Chatbot'
    case 'CONTACT_US':
      return 'Contact Us'
    case 'DESTINATION_PAGE':
      return 'Destination'
  }
}

export default function CrmDashboardScreen() {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('ALL')
  const statsQuery = useCrmStats()
  const leadsQuery = useCrmLeads({ search, status })

  const hasFilters = search.trim().length > 0 || status !== 'ALL'
  const leads = leadsQuery.data ?? []

  const resetFilters = () => {
    setSearch('')
    setStatus('ALL')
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

          {statsQuery.data ? (
            <View style={styles.summaryStrip}>
              <View style={styles.summaryTile}>
                <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>
                  {statsQuery.data.total}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Total Leads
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
                  {statsQuery.data.qualified}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>
                  Qualified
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
                onChangeText={setSearch}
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
                  onPress={() => setSearch('')}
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
                    accessibilityLabel={`Filter by ${opt.label}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => setStatus(opt.value)}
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

            {!leadsQuery.isLoading && !leadsQuery.isError ? (
              <View style={styles.resultsBar}>
                <Text maxFontSizeMultiplier={2} style={styles.resultsText}>
                  {leads.length} {leads.length === 1 ? 'lead' : 'leads'}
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
                description="Could not retrieve the CRM queue. Check your connection and try again."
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
                      ? 'No enquiries match your current search or status filter.'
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
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  summaryStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryTile: {
    flex: 1,
    minWidth: '22%',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 2,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.foreground,
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontSize: 11.5,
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
  touchBtn: {
    minHeight: MIN_TAP,
  },
  pressed: {
    opacity: 0.85,
  },
})
