import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { ArrowRight, Globe2, MapPin } from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { BlogPost, EventItem, StudyDestination, University } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { formatDate } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

export function FeaturedUniversitiesSection({
  universities,
  onKnowMore,
}: {
  universities: University[]
  onKnowMore: (uni: University) => void
}) {
  const router = useRouter()

  return (
    <View style={styles.section}>
      <SectionHeader title="Featured Universities" onViewAll={() => router.push('/(tabs)/universities')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
        {universities.map((uni) => (
          <Card key={uni.id} style={styles.uniCard}>
            <CardContent style={styles.uniContent}>
              <View style={styles.uniTop}>
                <Badge variant="outline">{uni.country}</Badge>
                <Badge variant="secondary">{uni.programmes.length} courses</Badge>
              </View>
              <Text style={styles.uniName} numberOfLines={2}>{uni.name}</Text>
              <View style={styles.locRow}>
                <MapPin size={14} color={colors.mutedForeground} />
                <Text style={styles.locText} numberOfLines={1}>
                  {uni.stateProvince ?? uni.country}
                </Text>
              </View>
              <View style={styles.uniBtns}>
                <Button size="sm" variant="outline" style={styles.flexBtn} onPress={() => router.push(`/universities/${uni.id}`)}>
                  Details
                </Button>
                <Button size="sm" variant="accent" style={styles.flexBtn} onPress={() => onKnowMore(uni)}>
                  Know More
                </Button>
              </View>
            </CardContent>
          </Card>
        ))}
      </ScrollView>
    </View>
  )
}

export function StudyDestinationsSection({ destinations }: { destinations: StudyDestination[] }) {
  const router = useRouter()

  return (
    <View style={styles.section}>
      <SectionHeader title="Study Destinations" actionLabel="Explore all" onViewAll={() => router.push('/destinations')} />
      <View style={styles.destGrid}>
        {destinations.slice(0, 4).map((dest) => (
          <Pressable key={dest.id} style={styles.destCard} onPress={() => router.push(`/destinations/${dest.slug}`)}>
            <Image source={{ uri: dest.imageUrl }} style={styles.destImg} contentFit="cover" />
            <View style={styles.destBody}>
              <View style={styles.destTitleRow}>
                <Globe2 size={14} color={colors.accent} />
                <Text style={styles.destName} numberOfLines={1}>{dest.country.split(' (')[0]}</Text>
              </View>
              <Text style={styles.destTag} numberOfLines={2}>{dest.tagline}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

export function LatestUpdatesSection({ blogs, events }: { blogs: BlogPost[]; events: EventItem[] }) {
  const router = useRouter()
  const nextEvent = events[0]

  return (
    <View style={styles.section}>
      {nextEvent ? (
        <Card style={styles.eventCard}>
          <CardContent style={styles.eventContent}>
            <View style={styles.eventBadgeRow}>
              <Badge variant="accent">Upcoming Event</Badge>
              <Text style={styles.eventDate}>{formatDate(nextEvent.eventDate)}</Text>
            </View>
            <Text style={styles.eventTitle}>{nextEvent.title}</Text>
            <Text style={styles.eventDesc} numberOfLines={2}>{nextEvent.description}</Text>
            <Button size="sm" variant="outline" fullWidth onPress={() => router.push(`/events/${nextEvent.id}`)}>
              View Event Details
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {blogs.length > 0 ? (
        <View style={styles.blogsWrap}>
          <SectionHeader title="Admissions Guides" actionLabel="All articles" onViewAll={() => router.push('/blogs')} />
          {blogs.slice(0, 2).map((blog) => (
            <Pressable key={blog.id} onPress={() => router.push(`/blogs/${blog.slug}`)}>
              <Card>
                <CardContent style={styles.blogContent}>
                  <Badge variant="outline">{blog.category}</Badge>
                  <Text style={styles.blogTitle}>{blog.title}</Text>
                  <Text style={styles.blogExcerpt} numberOfLines={2}>{blog.excerpt}</Text>
                </CardContent>
              </Card>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  )
}

function SectionHeader({
  title,
  actionLabel = 'View all',
  onViewAll,
}: {
  title: string
  actionLabel?: string
  onViewAll: () => void
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Pressable style={styles.linkRow} onPress={onViewAll} hitSlop={8}>
        <Text style={styles.linkText}>{actionLabel}</Text>
        <ArrowRight size={14} color={colors.accent} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: 14 },
  blogsWrap: { gap: 14, marginTop: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.foreground },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkText: { fontSize: 13.5, fontWeight: '700', color: colors.accent },
  hList: { gap: 14, paddingRight: 8 },
  uniCard: { width: 292 },
  uniContent: { paddingTop: 18, gap: 12 },
  uniTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  uniName: { fontSize: 16, fontWeight: '700', color: colors.foreground, minHeight: 44, lineHeight: 22 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  locText: { fontSize: 13, color: colors.mutedForeground, flex: 1 },
  uniBtns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  flexBtn: { flex: 1 },
  destGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  destCard: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  destImg: { width: '100%', height: 104 },
  destBody: { padding: 14, gap: 5 },
  destTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  destName: { fontSize: 14.5, fontWeight: '700', color: colors.foreground, flex: 1 },
  destTag: { fontSize: 12, lineHeight: 17, color: colors.mutedForeground },
  eventCard: { backgroundColor: colors.secondary, borderColor: '#FBCFE8' },
  eventContent: { paddingTop: 18, gap: 10 },
  eventBadgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eventDate: { fontSize: 12.5, fontWeight: '600', color: colors.secondaryForeground },
  eventTitle: { fontSize: 17, fontWeight: '700', color: colors.foreground },
  eventDesc: { fontSize: 13.5, lineHeight: 19, color: colors.mutedForeground },
  blogContent: { paddingTop: 18, gap: 8 },
  blogTitle: { fontSize: 15.5, fontWeight: '700', color: colors.foreground, lineHeight: 21 },
  blogExcerpt: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
})
