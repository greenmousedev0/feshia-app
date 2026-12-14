import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { ArrowRight, MapPin, MessageSquare } from 'lucide-react-native'
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { StudyDestination, University } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/StateViews'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export function StudyDestinationsRail({ destinations }: { destinations: StudyDestination[] }) {
  const router = useRouter()

  if (destinations.length === 0) return null

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Study Destinations"
        actionLabel="All"
        accessibilityLabel="View all study destinations"
        onViewAll={() => router.push('/destinations')}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.destRail}
      >
        {destinations.map((dest) => {
          const shortName = dest.country.split(' (')[0]
          return (
            <Pressable
              key={dest.id}
              accessibilityRole="button"
              accessibilityLabel={`Explore ${shortName} study destination`}
              style={({ pressed }) => [styles.destCard, pressed && styles.pressed]}
              onPress={() => router.push(`/destinations/${dest.slug}`)}
            >
              <Image source={{ uri: dest.imageUrl }} style={styles.destImg} contentFit="cover" />
              <View style={styles.destBody}>
                <Text style={styles.destName} numberOfLines={1}>
                  {shortName}
                </Text>
                <Text style={styles.destTag} numberOfLines={2}>
                  {dest.tagline}
                </Text>
              </View>
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

export function FeaturedUniversitiesSection({
  universities,
  isFiltering,
  isSearching = false,
  searchQuery,
  onClearSearch,
  onViewAllResults,
  onOpenAiSearch,
  onKnowMore,
}: {
  universities: University[]
  isFiltering: boolean
  isSearching?: boolean
  searchQuery: string
  onClearSearch: () => void
  onViewAllResults?: () => void
  onOpenAiSearch: () => void
  onKnowMore: (uni: University) => void
}) {
  const router = useRouter()

  return (
    <View style={styles.section}>
      <SectionHeader
        title={isFiltering ? `Matching Universities (${universities.length})` : 'Featured Universities'}
        actionLabel={isFiltering && onViewAllResults ? 'All results' : 'Directory'}
        accessibilityLabel={
          isFiltering && onViewAllResults
            ? 'View all search results'
            : 'Browse full university directory'
        }
        onViewAll={
          isFiltering && onViewAllResults
            ? onViewAllResults
            : () => router.push('/(tabs)/universities')
        }
      />

      {isSearching ? (
        <View style={styles.searchingRow}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.searchingText}>Searching universities...</Text>
        </View>
      ) : null}

      {universities.length === 0 && !isSearching ? (
        <EmptyState
          title={isFiltering ? `No matches for "${searchQuery.trim()}"` : 'No featured universities yet'}
          description={
            isFiltering
              ? 'Try another university, country, or course keyword, or ask AI Deep Search.'
              : 'Browse the full directory to explore all institutions.'
          }
          action={
            <View style={styles.emptyActions}>
              {isFiltering ? (
                <Button variant="outline" size="sm" style={styles.touchBtn} onPress={onClearSearch}>
                  Clear Search
                </Button>
              ) : null}
              <Button variant="accent" size="sm" style={styles.touchBtn} onPress={onOpenAiSearch}>
                Ask AI Search
              </Button>
            </View>
          }
        />
      ) : (
        <View style={styles.uniList}>
          {universities.map((uni) => {
            const leadProgramme = uni.programmes[0]
            return (
              <Card key={uni.id}>
                <CardContent style={styles.uniContent}>
                  <View style={styles.uniMetaRow}>
                    <View style={styles.locRow}>
                      <MapPin size={14} color={colors.mutedForeground} />
                      <Text style={styles.locText} numberOfLines={1}>
                        {uni.stateProvince ? `${uni.stateProvince} · ${uni.country}` : uni.country}
                      </Text>
                    </View>
                    <Badge variant="secondary">{uni.programmes.length} courses</Badge>
                  </View>

                  <Text style={styles.uniName}>{uni.name}</Text>

                  {leadProgramme ? (
                    <Text style={styles.programmeLine} numberOfLines={2}>
                      {leadProgramme.courseName}
                      {leadProgramme.tuition ? ` · ${leadProgramme.tuition}` : ''}
                    </Text>
                  ) : uni.overview ? (
                    <Text style={styles.programmeLine} numberOfLines={2}>
                      {uni.overview}
                    </Text>
                  ) : null}

                  <View style={styles.uniBtns}>
                    <Button
                      size="sm"
                      variant="outline"
                      style={[styles.flexBtn, styles.touchBtn]}
                      onPress={() => router.push(`/universities/${uni.id}`)}
                    >
                      Details
                    </Button>
                    <Button
                      size="sm"
                      variant="accent"
                      style={[styles.flexBtn, styles.touchBtn]}
                      onPress={() => onKnowMore(uni)}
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
  )
}

export function AdvisorSupportCard({ onPress }: { onPress: () => void }) {
  return (
    <Card style={styles.advisorCard}>
      <CardContent style={styles.advisorContent}>
        <View style={styles.advisorIconWrap}>
          <MessageSquare size={18} color={colors.accent} />
        </View>
        <View style={styles.advisorBody}>
          <Text style={styles.advisorTitle}>Talk to a FESHIA Advisor</Text>
          <Text style={styles.advisorSub}>
            Get matched with verified courses, tuition estimates, and visa steps.
          </Text>
        </View>
        <Button size="sm" variant="primary" style={styles.touchBtn} onPress={onPress}>
          Enquire
        </Button>
      </CardContent>
    </Card>
  )
}

function SectionHeader({
  title,
  actionLabel = 'View all',
  accessibilityLabel,
  onViewAll,
}: {
  title: string
  actionLabel?: string
  accessibilityLabel?: string
  onViewAll: () => void
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? actionLabel}
        style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
        onPress={onViewAll}
        hitSlop={6}
      >
        <Text style={styles.linkText}>{actionLabel}</Text>
        <ArrowRight size={14} color={colors.accent} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: colors.foreground,
    lineHeight: 24,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TAP,
    paddingHorizontal: 4,
    gap: 4,
  },
  linkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.accent,
  },
  destRail: {
    gap: 12,
    paddingRight: 4,
  },
  destCard: {
    width: 156,
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  destImg: {
    width: '100%',
    height: 92,
    backgroundColor: colors.muted,
  },
  destBody: {
    padding: 12,
    gap: 4,
  },
  destName: {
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
  uniContent: {
    paddingTop: 16,
    paddingBottom: 16,
    gap: 10,
  },
  uniMetaRow: {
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
  uniName: {
    fontSize: 16.5,
    fontWeight: '700',
    color: colors.foreground,
    lineHeight: 22,
  },
  programmeLine: {
    fontSize: 13,
    lineHeight: 18.5,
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
  emptyActions: {
    gap: 8,
  },
  searchingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  searchingText: {
    fontSize: 13,
    color: colors.mutedForeground,
    fontWeight: '500',
  },
  advisorCard: {
    backgroundColor: colors.secondary,
    borderColor: '#FBCFE8',
  },
  advisorContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 16,
    paddingBottom: 16,
  },
  advisorIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  advisorBody: {
    flex: 1,
    minWidth: 160,
    gap: 2,
  },
  advisorTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.foreground,
  },
  advisorSub: {
    fontSize: 12.5,
    lineHeight: 17.5,
    color: colors.secondaryForeground,
  },
  pressed: {
    opacity: 0.85,
  },
})
