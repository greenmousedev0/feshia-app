import { useRouter } from 'expo-router'
import { ArrowRight, Sparkles } from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useCmsSection,
  useDestinations,
  usePublicBlogs,
  usePublicEvents,
  useUniversities,
} from '@/api/publicApi'
import { LoadingState } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors } from '@/theme/tokens'
import { HomeHero } from './_components/HomeHero'
import {
  FeaturedUniversitiesSection,
  LatestUpdatesSection,
  StudyDestinationsSection,
} from './_components/HomeSections'

export default function HomeScreen() {
  const router = useRouter()
  const { openChat, openEnquiryModal } = useUiStore()
  const heroQuery = useCmsSection('home_hero')
  const universitiesQuery = useUniversities()
  const destinationsQuery = useDestinations()
  const blogsQuery = usePublicBlogs()
  const eventsQuery = usePublicEvents()

  if (universitiesQuery.isLoading || destinationsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading FESHIA..." />
      </SafeAreaView>
    )
  }

  const hero = heroQuery.data?.content ?? {
    headline: 'Discover Global Universities. Navigate Admissions With Confidence.',
    subheadline:
      'Explore verified institutions across the UK, USA, Canada, Germany, China, and Russia — backed by AI research and dedicated FESHIA advisors.',
    primaryCta: 'Explore Universities',
    secondaryCta: 'Talk to a Consultant',
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <HomeHero
          headline={hero.headline}
          subheadline={hero.subheadline}
          primaryCta={hero.primaryCta}
          secondaryCta={hero.secondaryCta}
          onPrimaryPress={() => router.push('/(tabs)/universities')}
          onSecondaryPress={() => openEnquiryModal({ source: 'TALK_TO_CONSULTANT' })}
          onOpenChat={openChat}
        />

        <FeaturedUniversitiesSection
          universities={(universitiesQuery.data ?? []).filter((u) => u.isFeatured)}
          onKnowMore={(uni) =>
            openEnquiryModal({
              source: 'UNIVERSITY_KNOW_MORE',
              universityId: uni.id,
              universityName: uni.name,
              destinationCountry: uni.country,
            })
          }
        />

        <StudyDestinationsSection destinations={destinationsQuery.data ?? []} />

        <LatestUpdatesSection
          blogs={blogsQuery.data ?? []}
          events={eventsQuery.data ?? []}
        />

        <Pressable style={styles.aiBanner} onPress={() => router.push('/(tabs)/ai-search')}>
          <Sparkles size={22} color="#FFFFFF" />
          <View style={styles.aiBannerText}>
            <Text style={styles.aiBannerTitle}>Try AI-Powered Deep Search</Text>
            <Text style={styles.aiBannerSub}>
              Ask natural-language questions about courses, tuition & visas
            </Text>
          </View>
          <ArrowRight size={18} color="#FCE7F3" />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingBottom: 36, gap: 24 },
  aiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.accent,
    borderRadius: 18,
    padding: 18,
  },
  aiBannerText: { flex: 1, gap: 3 },
  aiBannerTitle: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  aiBannerSub: { fontSize: 12.5, lineHeight: 18, color: '#FCE7F3' },
})
