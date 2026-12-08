import { Image } from 'expo-image'
import { Link, useRouter } from 'expo-router'
import {
  ArrowRight,
  Bot,
  Calendar,
  Globe2,
  GraduationCap,
  MapPin,
  Sparkles,
} from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useCmsSection,
  useDestinations,
  usePublicBlogs,
  usePublicEvents,
  useUniversities,
} from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { LoadingState } from '@/components/ui/StateViews'
import { formatDate } from '@/lib/utils'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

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

  const featured = (universitiesQuery.data ?? []).filter((u) => u.isFeatured)
  const destinations = destinationsQuery.data ?? []
  const latestBlogs = (blogsQuery.data ?? []).slice(0, 2)
  const nextEvent = (eventsQuery.data ?? [])[0]

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandIcon}>
              <GraduationCap size={18} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.brandName}>FESHIA</Text>
              <Text style={styles.brandTag}>Edufacts Consulting</Text>
            </View>
          </View>
          <Pressable style={styles.chatPill} onPress={openChat}>
            <Bot size={15} color={colors.accent} />
            <Text style={styles.chatPillText}>AI Assistant</Text>
          </Pressable>
        </View>

        <View style={styles.heroCard}>
          <Badge variant="accent" style={styles.heroBadge}>
            Global Admissions & AI Discovery
          </Badge>
          <Text style={styles.heroTitle}>{hero.headline}</Text>
          <Text style={styles.heroSub}>{hero.subheadline}</Text>
          <View style={styles.heroActions}>
            <Button
              variant="accent"
              style={styles.heroBtn}
              onPress={() => router.push('/(tabs)/universities')}
            >
              {hero.primaryCta}
            </Button>
            <Button
              variant="outline"
              style={styles.heroOutlineBtn}
              textStyle={styles.heroOutlineText}
              onPress={() => openEnquiryModal({ source: 'TALK_TO_CONSULTANT' })}
            >
              {hero.secondaryCta}
            </Button>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Featured Universities</Text>
          <Link href="/(tabs)/universities" asChild>
            <Pressable style={styles.linkRow}>
              <Text style={styles.linkText}>View all</Text>
              <ArrowRight size={14} color={colors.accent} />
            </Pressable>
          </Link>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
          {featured.map((uni) => (
            <Card key={uni.id} style={styles.uniCard}>
              <CardContent style={styles.uniContent}>
                <View style={styles.uniTop}>
                  <Badge variant="outline">{uni.country}</Badge>
                  <Badge variant="secondary">{uni.programmes.length} courses</Badge>
                </View>
                <Text style={styles.uniName} numberOfLines={2}>
                  {uni.name}
                </Text>
                <View style={styles.locRow}>
                  <MapPin size={13} color={colors.mutedForeground} />
                  <Text style={styles.locText} numberOfLines={1}>
                    {uni.stateProvince ?? uni.country}
                  </Text>
                </View>
                <View style={styles.uniBtns}>
                  <Button
                    size="sm"
                    variant="outline"
                    style={styles.flexBtn}
                    onPress={() => router.push(`/universities/${uni.id}`)}
                  >
                    Details
                  </Button>
                  <Button
                    size="sm"
                    variant="accent"
                    style={styles.flexBtn}
                    onPress={() =>
                      openEnquiryModal({
                        source: 'UNIVERSITY_KNOW_MORE',
                        universityId: uni.id,
                        universityName: uni.name,
                        destinationCountry: uni.country,
                      })
                    }
                  >
                    Know More
                  </Button>
                </View>
              </CardContent>
            </Card>
          ))}
        </ScrollView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Study Destinations</Text>
          <Pressable style={styles.linkRow} onPress={() => router.push('/destinations')}>
            <Text style={styles.linkText}>Explore all</Text>
            <ArrowRight size={14} color={colors.accent} />
          </Pressable>
        </View>

        <View style={styles.destGrid}>
          {destinations.slice(0, 4).map((dest) => (
            <Pressable
              key={dest.id}
              style={styles.destCard}
              onPress={() => router.push(`/destinations/${dest.slug}`)}
            >
              <Image source={{ uri: dest.imageUrl }} style={styles.destImg} contentFit="cover" />
              <View style={styles.destBody}>
                <View style={styles.destTitleRow}>
                  <Globe2 size={14} color={colors.accent} />
                  <Text style={styles.destName} numberOfLines={1}>
                    {dest.country.split(' (')[0]}
                  </Text>
                </View>
                <Text style={styles.destTag} numberOfLines={2}>
                  {dest.tagline}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        {nextEvent ? (
          <Card style={styles.eventCard}>
            <CardContent style={styles.eventContent}>
              <View style={styles.eventBadgeRow}>
                <Badge variant="accent">Upcoming Event</Badge>
                <Text style={styles.eventDate}>{formatDate(nextEvent.eventDate)}</Text>
              </View>
              <Text style={styles.eventTitle}>{nextEvent.title}</Text>
              <Text style={styles.eventDesc} numberOfLines={2}>
                {nextEvent.description}
              </Text>
              <Button
                size="sm"
                variant="outline"
                onPress={() => router.push(`/events/${nextEvent.id}`)}
              >
                View Event Details
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {latestBlogs.length > 0 ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Admissions Guides</Text>
              <Pressable style={styles.linkRow} onPress={() => router.push('/blogs')}>
                <Text style={styles.linkText}>All articles</Text>
                <ArrowRight size={14} color={colors.accent} />
              </Pressable>
            </View>
            <View style={styles.blogList}>
              {latestBlogs.map((blog) => (
                <Pressable key={blog.id} onPress={() => router.push(`/blogs/${blog.slug}`)}>
                  <Card>
                    <CardContent style={styles.blogContent}>
                      <Badge variant="outline">{blog.category}</Badge>
                      <Text style={styles.blogTitle}>{blog.title}</Text>
                      <Text style={styles.blogExcerpt} numberOfLines={2}>
                        {blog.excerpt}
                      </Text>
                    </CardContent>
                  </Card>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        <Pressable style={styles.aiBanner} onPress={() => router.push('/(tabs)/ai-search')}>
          <Sparkles size={20} color="#FFFFFF" />
          <View style={styles.aiBannerText}>
            <Text style={styles.aiBannerTitle}>Try AI-Powered Deep Search</Text>
            <Text style={styles.aiBannerSub}>
              Ask natural-language questions about courses, tuition & visas
            </Text>
          </View>
          <Calendar size={18} color="#F9A8D4" />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 32, gap: 18 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 17, fontWeight: '800', color: colors.foreground, letterSpacing: 0.5 },
  brandTag: { fontSize: 11, color: colors.mutedForeground },
  chatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chatPillText: { fontSize: 12, fontWeight: '700', color: colors.secondaryForeground },
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: radii.xl,
    padding: 20,
    gap: 12,
  },
  heroBadge: { alignSelf: 'flex-start' },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', lineHeight: 28 },
  heroSub: { fontSize: 13.5, lineHeight: 20, color: '#CBD5E1' },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  heroBtn: { flex: 1 },
  heroOutlineBtn: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.22)' },
  heroOutlineText: { color: '#FFFFFF' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.foreground },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkText: { fontSize: 13, fontWeight: '600', color: colors.accent },
  hList: { gap: 12, paddingRight: 8 },
  uniCard: { width: 265 },
  uniContent: { paddingTop: 14, gap: 10 },
  uniTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  uniName: { fontSize: 15, fontWeight: '700', color: colors.foreground, minHeight: 40 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locText: { fontSize: 12, color: colors.mutedForeground, flex: 1 },
  uniBtns: { flexDirection: 'row', gap: 8, marginTop: 4 },
  flexBtn: { flex: 1 },
  destGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  destCard: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  destImg: { width: '100%', height: 92 },
  destBody: { padding: 12, gap: 4 },
  destTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  destName: { fontSize: 14, fontWeight: '700', color: colors.foreground, flex: 1 },
  destTag: { fontSize: 11.5, lineHeight: 16, color: colors.mutedForeground },
  eventCard: { backgroundColor: colors.secondary, borderColor: '#FBCFE8' },
  eventContent: { paddingTop: 14, gap: 8 },
  eventBadgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eventDate: { fontSize: 12, fontWeight: '600', color: colors.secondaryForeground },
  eventTitle: { fontSize: 16, fontWeight: '700', color: colors.foreground },
  eventDesc: { fontSize: 13, lineHeight: 18, color: colors.mutedForeground },
  blogList: { gap: 10 },
  blogContent: { paddingTop: 14, gap: 6 },
  blogTitle: { fontSize: 15, fontWeight: '700', color: colors.foreground },
  blogExcerpt: { fontSize: 12.5, lineHeight: 18, color: colors.mutedForeground },
  aiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.accent,
    borderRadius: radii.xl,
    padding: 16,
  },
  aiBannerText: { flex: 1, gap: 2 },
  aiBannerTitle: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  aiBannerSub: { fontSize: 12, color: '#FCE7F3' },
})
