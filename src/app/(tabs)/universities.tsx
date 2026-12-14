import { useMemo, useState } from 'react'
import { useRouter } from 'expo-router'
import { MapPin, Search, X } from 'lucide-react-native'
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicCountries, useUniversities } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44
const FALLBACK_COUNTRIES = ['United Kingdom', 'United States', 'Canada', 'Germany', 'China', 'Russia']

export default function UniversitiesScreen() {
  const router = useRouter()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const [search, setSearch] = useState('')
  const [country, setCountry] = useState('ALL')

  const countriesQuery = usePublicCountries()
  const countryChips = useMemo(() => {
    const list = countriesQuery.data?.countries?.length
      ? countriesQuery.data.countries
      : FALLBACK_COUNTRIES
    return ['ALL', ...list]
  }, [countriesQuery.data])

  const universitiesQuery = useUniversities({ search, country })
  const universities = universitiesQuery.data ?? []
  const hasSearch = search.trim().length > 0
  const hasActiveFilters = hasSearch || country !== 'ALL'

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.container}>
        <ScreenHeader
          title="Universities"
          description="Verified institutions aggregated from Hipo, Univs, DEQAR & Edlink."
        />

        <View style={styles.searchBar}>
          <Search size={18} color={colors.mutedForeground} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            placeholder="Search universities, countries, or courses..."
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Search universities, countries, or courses"
            style={styles.searchInput}
            clearButtonMode="never"
          />
          {hasSearch ? (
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
          contentContainerStyle={styles.chipsRow}
          style={styles.chipsWrap}
          keyboardShouldPersistTaps="handled"
        >
          {countryChips.map((c) => {
            const active = country === c
            const label = c === 'ALL' ? 'All Countries' : c
            return (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${label}`}
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.chip,
                  active && styles.chipActive,
                  pressed && styles.pressed,
                ]}
                onPress={() => setCountry(c)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
              </Pressable>
            )
          })}
        </ScrollView>

        {universitiesQuery.isLoading ? (
          <LoadingState label="Searching university directory..." />
        ) : universitiesQuery.isError ? (
          <View style={styles.errorWrap}>
            <EmptyState
              title="Unable to load universities"
              description="We could not reach the university directory right now. Check your connection and try again."
              action={
                <Button
                  variant="accent"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading universities"
                  onPress={() => universitiesQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          </View>
        ) : (
          <FlatList
            data={universities}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              universities.length > 0 ? (
                <Text style={styles.countText}>
                  {universities.length}{' '}
                  {universities.length === 1 ? 'university' : 'universities'}
                  {country !== 'ALL' ? ` in ${country}` : ''}
                </Text>
              ) : undefined
            }
            ListEmptyComponent={
              <EmptyState
                title="No matching universities"
                description="Try adjusting your country filter or search keywords."
                action={
                  hasActiveFilters ? (
                    <Button
                      variant="outline"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Reset university filters"
                      onPress={() => {
                        setSearch('')
                        setCountry('ALL')
                      }}
                    >
                      Reset Filters
                    </Button>
                  ) : undefined
                }
              />
            }
            renderItem={({ item }) => {
              const leadProgramme = item.programmes[0]
              const sourceLabels = item.sources.map((s) => s.provider).join(' · ')
              const locationLabel = item.stateProvince
                ? `${item.stateProvince} · ${item.country}`
                : item.country

              return (
                <Card>
                  <CardContent style={styles.cardBody}>
                    <View style={styles.cardTop}>
                      <View style={styles.locRow}>
                        <MapPin size={14} color={colors.mutedForeground} />
                        <Text style={styles.locText} numberOfLines={2}>
                          {locationLabel}
                        </Text>
                      </View>
                      <Badge variant="secondary">{item.programmes.length} courses</Badge>
                    </View>

                    <Text style={styles.uniName}>{item.name}</Text>

                    {leadProgramme ? (
                      <View style={styles.programmeBox}>
                        <Text style={styles.programmeTitle} numberOfLines={2}>
                          {leadProgramme.courseName}
                        </Text>
                        <Text style={styles.programmeMeta} numberOfLines={2}>
                          {leadProgramme.level}
                          {leadProgramme.tuition
                            ? ` · ${leadProgramme.tuition}`
                            : ' · Tuition unavailable'}
                          {item.programmes.length > 1
                            ? ` (+${item.programmes.length - 1} more)`
                            : ''}
                        </Text>
                      </View>
                    ) : null}

                    {item.overview ? (
                      <Text style={styles.overview} numberOfLines={2}>
                        {item.overview}
                      </Text>
                    ) : null}

                    {sourceLabels ? (
                      <Text style={styles.sourceMeta} numberOfLines={1}>
                        Sources: {sourceLabels}
                      </Text>
                    ) : null}

                    <View style={styles.actions}>
                      <Button
                        size="sm"
                        variant="outline"
                        style={[styles.flexBtn, styles.touchBtn]}
                        accessibilityLabel={`View details for ${item.name}`}
                        onPress={() => router.push(`/universities/${item.id}`)}
                      >
                        Details
                      </Button>
                      <Button
                        size="sm"
                        variant="accent"
                        style={[styles.flexBtn, styles.touchBtn]}
                        accessibilityLabel={`Enquire about ${item.name}`}
                        onPress={() =>
                          openEnquiryModal({
                            source: 'UNIVERSITY_KNOW_MORE',
                            universityId: item.id,
                            universityName: item.name,
                            destinationCountry: item.country,
                          })
                        }
                      >
                        Know More
                      </Button>
                    </View>
                  </CardContent>
                </Card>
              )
            }}
          />
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.xl,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 4,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    minHeight: MIN_TAP,
    fontSize: 14.5,
    color: colors.foreground,
    paddingVertical: 6,
  },
  clearBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  chipsWrap: { flexGrow: 0, marginBottom: 14 },
  chipsRow: { gap: 8, alignItems: 'center', paddingVertical: 2 },
  chip: {
    minHeight: MIN_TAP,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.mutedForeground },
  chipTextActive: { color: colors.primaryForeground },
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 28,
  },
  listContent: { gap: 12, paddingBottom: 32 },
  countText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  cardBody: { paddingTop: 16, paddingBottom: 16, gap: 10 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  locRow: { flex: 1, minWidth: 140, flexDirection: 'row', alignItems: 'center', gap: 5 },
  locText: { flex: 1, fontSize: 12.5, fontWeight: '500', color: colors.mutedForeground },
  uniName: { fontSize: 16.5, fontWeight: '700', color: colors.foreground, lineHeight: 22 },
  programmeBox: {
    backgroundColor: colors.muted,
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  programmeTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.foreground,
    lineHeight: 19,
  },
  programmeMeta: {
    fontSize: 12.5,
    color: colors.mutedForeground,
    lineHeight: 18,
  },
  overview: { fontSize: 13.5, lineHeight: 19, color: colors.mutedForeground },
  sourceMeta: { fontSize: 12, color: colors.mutedForeground },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  flexBtn: { flex: 1, minWidth: 120 },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})

