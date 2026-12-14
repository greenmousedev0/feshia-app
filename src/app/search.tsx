import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  AlertCircle,
  AlertTriangle,
  Globe2,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native'
import { extract_message } from '@/api/client'
import {
  DEFAULT_AI_DISCLAIMER,
  useAiDeepSearch,
  useDestinations,
  usePublicCountries,
  useUniversities,
  type AiDeepSearchResult,
} from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'
import { AiSearchResults } from './(tabs)/_components/AiSearchResults'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

type SearchMode = 'directory' | 'ai'

export default function InnerSearchScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ q?: string; country?: string; mode?: string }>()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)

  const initialQuery = typeof params.q === 'string' ? params.q : ''
  const initialCountry =
    typeof params.country === 'string' && params.country.trim()
      ? params.country.trim()
      : 'ALL'
  const initialMode: SearchMode = params.mode === 'ai' ? 'ai' : 'directory'

  const [mode, setMode] = useState<SearchMode>(initialMode)
  const [searchText, setSearchText] = useState(initialQuery)
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.trim())
  const [country, setCountry] = useState(initialCountry)

  const [aiResult, setAiResult] = useState<AiDeepSearchResult | null>(null)
  const [aiSessionId, setAiSessionId] = useState<string | undefined>(undefined)
  const [aiError, setAiError] = useState<string | null>(null)
  const lastAutoAiQueryRef = useRef<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchText.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [searchText])

  const countriesQuery = usePublicCountries()
  const destinationsQuery = useDestinations()
  const universitiesQuery = useUniversities({
    search: debouncedQuery || undefined,
    country: country === 'ALL' ? undefined : country,
  })
  const aiSearchMutation = useAiDeepSearch()

  const countryChips = useMemo(() => {
    const list = countriesQuery.data?.countries ?? []
    return ['ALL', ...list]
  }, [countriesQuery.data])

  const matchingDestinations = useMemo(() => {
    const items = destinationsQuery.data ?? []
    const q = debouncedQuery.toLowerCase()
    return items.filter((dest) => {
      const matchesCountry =
        country === 'ALL' ||
        dest.country.toLowerCase().includes(country.toLowerCase()) ||
        country.toLowerCase().includes(dest.country.split(' (')[0].toLowerCase())
      if (!matchesCountry) return false
      if (!q) return true
      return (
        dest.country.toLowerCase().includes(q) ||
        dest.tagline.toLowerCase().includes(q) ||
        dest.description.toLowerCase().includes(q)
      )
    })
  }, [destinationsQuery.data, debouncedQuery, country])

  const universities = universitiesQuery.data ?? []

  const runAiSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchText).trim()
    if (q.length < 3) {
      setAiError('Enter at least 3 characters to run AI Deep Search.')
      return
    }
    setAiError(null)
    try {
      const res = await aiSearchMutation.mutateAsync({
        query: q,
        country,
        sessionId: aiSessionId,
      })
      if (res.sessionId) {
        setAiSessionId(res.sessionId)
      }
      setAiResult(res)
    } catch (err) {
      setAiError(
        extract_message(
          err,
          'Unable to complete AI Deep Search right now. Please try again.',
        ),
      )
    }
  }

  useEffect(() => {
    if (
      mode === 'ai' &&
      initialMode === 'ai' &&
      initialQuery.trim().length >= 3 &&
      lastAutoAiQueryRef.current !== initialQuery.trim()
    ) {
      lastAutoAiQueryRef.current = initialQuery.trim()
      void runAiSearch(initialQuery.trim())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialMode, initialQuery])

  const handleSwitchToAi = (autoRun = false) => {
    setMode('ai')
    if (autoRun && searchText.trim().length >= 3) {
      void runAiSearch(searchText.trim())
    }
  }

  const hasSearch = searchText.trim().length > 0
  const isDebouncing = searchText.trim() !== debouncedQuery

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          showBack
          eyebrow="Directory & AI"
          title="Search FESHIA"
          description="Search verified universities and destinations, or ask AI Deep Search."
        />

        <View style={styles.searchBar}>
          <Search size={18} color={colors.mutedForeground} />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={() => {
              if (mode === 'ai') {
                void runAiSearch()
              } else {
                setDebouncedQuery(searchText.trim())
              }
            }}
            returnKeyType="search"
            placeholder={
              mode === 'ai'
                ? 'Ask AI about tuition, visas, or courses...'
                : 'Search universities, destinations, or courses...'
            }
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Search universities, destinations, or ask AI"
            style={styles.searchInput}
            clearButtonMode="never"
            autoFocus={!initialQuery}
          />
          {hasSearch ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => {
                setSearchText('')
                setDebouncedQuery('')
                setAiError(null)
              }}
              style={styles.iconBtn}
              hitSlop={4}
            >
              <X size={16} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.modeTabs} accessibilityRole="tablist">
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'directory' }}
            accessibilityLabel="Directory search mode"
            onPress={() => setMode('directory')}
            style={({ pressed }) => [
              styles.modeTab,
              mode === 'directory' && styles.modeTabActive,
              pressed && styles.pressed,
            ]}
          >
            <Globe2
              size={15}
              color={mode === 'directory' ? colors.primaryForeground : colors.foreground}
            />
            <Text
              style={[
                styles.modeTabText,
                mode === 'directory' && styles.modeTabTextActive,
              ]}
            >
              Directory
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'ai' }}
            accessibilityLabel="AI Deep Search mode"
            onPress={() => handleSwitchToAi(false)}
            style={({ pressed }) => [
              styles.modeTab,
              mode === 'ai' && styles.modeTabAiActive,
              pressed && styles.pressed,
            ]}
          >
            <Sparkles
              size={15}
              color={mode === 'ai' ? colors.accentForeground : colors.accent}
            />
            <Text
              style={[
                styles.modeTabText,
                mode === 'ai' && styles.modeTabTextActive,
              ]}
            >
              AI Deep Search
            </Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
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
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {label}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>

        {mode === 'directory' ? (
          <View style={styles.resultsSection}>
            {isDebouncing || universitiesQuery.isFetching ? (
              <View style={styles.inlineLoading}>
                <ActivityIndicator size="small" color={colors.accent} />
                <Text style={styles.inlineLoadingText}>Searching directory...</Text>
              </View>
            ) : null}

            {matchingDestinations.length > 0 ? (
              <View style={styles.block}>
                <Text style={styles.sectionHeading}>
                  Study Destinations ({matchingDestinations.length})
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.destRail}
                >
                  {matchingDestinations.map((dest) => {
                    const shortName = dest.country.split(' (')[0]
                    return (
                      <Pressable
                        key={dest.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Explore ${shortName} destination guide`}
                        onPress={() => router.push(`/destinations/${dest.slug}`)}
                        style={({ pressed }) => [
                          styles.destCard,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.destTitle} numberOfLines={1}>
                          {shortName}
                        </Text>
                        <Text style={styles.destTag} numberOfLines={2}>
                          {dest.tagline}
                        </Text>
                      </Pressable>
                    )
                  })}
                </ScrollView>
              </View>
            ) : null}

            <View style={styles.block}>
              <Text style={styles.sectionHeading}>
                Universities ({universities.length})
              </Text>

              {universitiesQuery.isLoading && !universitiesQuery.data ? (
                <LoadingState label="Searching universities..." />
              ) : universitiesQuery.isError ? (
                <EmptyState
                  title="Unable to search universities"
                  description="Check your connection and try again."
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      onPress={() => universitiesQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : universities.length === 0 ? (
                <EmptyState
                  title={
                    debouncedQuery
                      ? `No universities found for "${debouncedQuery}"`
                      : 'No matching universities'
                  }
                  description="Try a different keyword or country filter, or ask AI Deep Search for natural-language recommendations."
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      icon={<Sparkles size={14} color={colors.accentForeground} />}
                      onPress={() => handleSwitchToAi(true)}
                    >
                      Ask AI Deep Search
                    </Button>
                  }
                />
              ) : (
                <View style={styles.uniList}>
                  {universities.map((u) => {
                    const leadProgramme = u.programmes[0]
                    const locationLabel = u.stateProvince
                      ? `${u.stateProvince} · ${u.country}`
                      : u.country
                    return (
                      <Card key={u.id}>
                        <CardContent style={styles.uniBody}>
                          <View style={styles.uniTop}>
                            <View style={styles.locRow}>
                              <MapPin size={14} color={colors.mutedForeground} />
                              <Text style={styles.locText} numberOfLines={1}>
                                {locationLabel}
                              </Text>
                            </View>
                            <Badge variant="secondary">
                              {`${u.programmes.length} courses`}
                            </Badge>
                          </View>

                          <Text style={styles.uniTitle}>{u.name}</Text>

                          {leadProgramme ? (
                            <Text style={styles.programmeLine} numberOfLines={2}>
                              {leadProgramme.courseName}
                              {leadProgramme.tuition ? ` · ${leadProgramme.tuition}` : ''}
                            </Text>
                          ) : u.overview ? (
                            <Text style={styles.uniOverview} numberOfLines={2}>
                              {u.overview}
                            </Text>
                          ) : null}

                          <View style={styles.uniBtns}>
                            <Button
                              size="sm"
                              variant="outline"
                              style={[styles.flexBtn, styles.touchBtn]}
                              accessibilityLabel={`View details for ${u.name}`}
                              onPress={() => router.push(`/universities/${u.id}`)}
                            >
                              Details
                            </Button>
                            <Button
                              size="sm"
                              variant="accent"
                              style={[styles.flexBtn, styles.touchBtn]}
                              accessibilityLabel={`Enquire about ${u.name}`}
                              onPress={() =>
                                openEnquiryModal({
                                  source: 'UNIVERSITY_KNOW_MORE',
                                  universityId: u.id,
                                  universityName: u.name,
                                  destinationCountry: u.country,
                                })
                              }
                            >
                              Know More
                            </Button>
                          </View>
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.resultsSection}>
            <Button
              variant="accent"
              fullWidth
              icon={<Sparkles size={16} color={colors.accentForeground} />}
              loading={aiSearchMutation.isPending}
              accessibilityLabel="Run AI Deep Search"
              onPress={() => void runAiSearch()}
            >
              Run AI Deep Search
            </Button>

            {aiError ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <AlertCircle size={18} color={colors.destructive} />
                <View style={styles.errorBody}>
                  <Text style={styles.errorTitle}>Search could not complete</Text>
                  <Text style={styles.errorText}>{aiError}</Text>
                  <Button
                    variant="outline"
                    size="sm"
                    style={styles.touchBtn}
                    onPress={() => void runAiSearch()}
                  >
                    Try Again
                  </Button>
                </View>
              </View>
            ) : null}

            {!aiResult ? (
              <View style={styles.disclaimer} accessibilityRole="text">
                <AlertTriangle size={16} color={colors.warning} />
                <Text style={styles.disclaimerText}>{DEFAULT_AI_DISCLAIMER}</Text>
              </View>
            ) : (
              <AiSearchResults
                result={aiResult}
                onTalkToConsultant={() =>
                  openEnquiryModal({
                    source: 'AI_SEARCH',
                    destinationCountry: country === 'ALL' ? '' : country,
                  })
                }
                onKnowMore={(u) =>
                  openEnquiryModal({
                    source: 'AI_SEARCH',
                    universityId: u.id,
                    universityName: u.name,
                    destinationCountry: u.country,
                  })
                }
              />
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 14,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.xl,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  searchInput: {
    flex: 1,
    minHeight: MIN_TAP,
    fontSize: 14.5,
    color: colors.foreground,
    paddingVertical: 6,
  },
  iconBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  modeTabs: {
    flexDirection: 'row',
    gap: 10,
  },
  modeTab: {
    flex: 1,
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radii.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
  },
  modeTabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  modeTabAiActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  modeTabText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  modeTabTextActive: {
    color: '#FFFFFF',
  },
  chipsRow: {
    gap: 8,
    paddingRight: 4,
  },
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
  chipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  chipTextActive: {
    color: colors.secondaryForeground,
  },
  resultsSection: {
    gap: 16,
  },
  inlineLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineLoadingText: {
    fontSize: 13,
    color: colors.mutedForeground,
    fontWeight: '500',
  },
  block: {
    gap: 10,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.foreground,
    lineHeight: 22,
  },
  destRail: {
    gap: 10,
    paddingRight: 4,
  },
  destCard: {
    width: 176,
    minHeight: MIN_TAP,
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 4,
  },
  destTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  destTag: {
    fontSize: 12,
    lineHeight: 16.5,
    color: colors.mutedForeground,
  },
  uniList: {
    gap: 12,
  },
  uniBody: {
    paddingTop: 16,
    paddingBottom: 16,
    gap: 10,
  },
  uniTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  locRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.mutedForeground,
  },
  uniTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: colors.foreground,
    lineHeight: 22,
  },
  programmeLine: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18.5,
    color: colors.foreground,
  },
  uniOverview: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.mutedForeground,
  },
  uniBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  flexBtn: {
    flex: 1,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.destructive,
    borderRadius: radii.lg,
    padding: 14,
  },
  errorBody: { flex: 1, gap: 6 },
  errorTitle: { fontSize: 14, fontWeight: '700', color: colors.destructive },
  errorText: { fontSize: 13, lineHeight: 19, color: colors.foreground },
  disclaimer: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radii.lg,
    padding: 14,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    color: colors.warning,
  },
  pressed: {
    opacity: 0.85,
  },
})
