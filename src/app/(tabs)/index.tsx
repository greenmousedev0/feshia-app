import { useMemo, useState } from 'react'
import { useRouter } from 'expo-router'
import { ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useDestinations, useUniversities } from '@/api/publicApi'
import { Button } from '@/components/ui/Button'
import { EmptyState, LoadingState } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors } from '@/theme/tokens'
import { HomeHero } from './_components/HomeHero'
import {
  AdvisorSupportCard,
  FeaturedUniversitiesSection,
  StudyDestinationsRail,
} from './_components/HomeSections'
import { UniversityImageSlider } from './_components/UniversitySlider'

export default function HomeScreen() {
  const { openChat, openEnquiryModal } = useUiStore()
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const trimmedQuery = searchQuery.trim()

  const universitiesQuery = useUniversities(
    trimmedQuery ? { search: trimmedQuery } : { featured: true },
  )
  const destinationsQuery = useDestinations()

  const visibleDestinations = useMemo(() => {
    const items = destinationsQuery.data ?? []
    if (!trimmedQuery) return items
    const q = trimmedQuery.toLowerCase()
    return items.filter(
      (dest) =>
        dest.country.toLowerCase().includes(q) ||
        dest.tagline.toLowerCase().includes(q),
    )
  }, [destinationsQuery.data, trimmedQuery])

  const visibleUniversities = useMemo(() => {
    const items = universitiesQuery.data ?? []
    if (trimmedQuery) return items
    return items.filter((u) => u.isFeatured)
  }, [universitiesQuery.data, trimmedQuery])

  if (universitiesQuery.isLoading || destinationsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading FESHIA..." />
      </SafeAreaView>
    )
  }

  if (universitiesQuery.isError || destinationsQuery.isError) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.errorWrap}>
          <EmptyState
            title="Unable to load FESHIA"
            description="We could not reach the university and destination catalog. Check your connection and try again."
            action={
              <Button
                variant="accent"
                size="sm"
                onPress={() => {
                  universitiesQuery.refetch()
                  destinationsQuery.refetch()
                }}
              >
                Retry
              </Button>
            }
          />
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <HomeHero
          searchQuery={searchQuery}
          onChangeSearch={setSearchQuery}
          onSubmitSearch={() => {
            if (!trimmedQuery) router.push('/(tabs)/universities')
          }}
          onOpenAiSearch={() => router.push('/(tabs)/ai-search')}
          onOpenChat={openChat}
        />

        <UniversityImageSlider
          universities={visibleUniversities}
          destinations={destinationsQuery.data ?? []}
        />

        <StudyDestinationsRail destinations={visibleDestinations} />

        <FeaturedUniversitiesSection
          universities={visibleUniversities}
          isFiltering={Boolean(trimmedQuery)}
          searchQuery={searchQuery}
          onClearSearch={() => setSearchQuery('')}
          onOpenAiSearch={() => router.push('/(tabs)/ai-search')}
          onKnowMore={(uni) =>
            openEnquiryModal({
              source: 'UNIVERSITY_KNOW_MORE',
              universityId: uni.id,
              universityName: uni.name,
              destinationCountry: uni.country,
            })
          }
        />

        <AdvisorSupportCard
          onPress={() => openEnquiryModal({ source: 'TALK_TO_CONSULTANT' })}
        />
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
    gap: 22,
  },
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
})
