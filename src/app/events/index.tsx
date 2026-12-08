import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { Calendar, MapPin } from 'lucide-react-native'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicEvents } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDateTime } from '@/lib/utils'
import { colors } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function EventsIndexScreen() {
  const router = useRouter()
  const eventsQuery = usePublicEvents()

  if (eventsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <LoadingState label="Loading events..." />
      </SafeAreaView>
    )
  }

  if (eventsQuery.isError) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.padded}>
          <ScreenHeader title="Events" showBack />
          <View style={styles.stateWrap}>
            <EmptyState
              title="Unable to load events"
              description="We could not reach the FESHIA events schedule. Check your connection and try again."
              action={
                <Button
                  variant="accent"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading events"
                  onPress={() => eventsQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          </View>
        </View>
      </SafeAreaView>
    )
  }

  const events = eventsQuery.data ?? []

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.contentColumn}>
          <ScreenHeader
            title="Events"
            description="Join FESHIA admissions webinars, university fairs, and visa workshops."
            showBack
          />

          {events.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              description="Webinars, university fairs, and visa clinics will be listed here."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Refresh events schedule"
                  onPress={() => eventsQuery.refetch()}
                >
                  Refresh
                </Button>
              }
            />
          ) : (
            <View style={styles.list}>
              {events.map((evt) => (
                <Pressable
                  key={evt.id}
                  accessibilityRole="button"
                  accessibilityLabel={`View event: ${evt.title}`}
                  style={({ pressed }) => [styles.cardPressable, pressed && styles.pressed]}
                  onPress={() => router.push(`/events/${evt.id}`)}
                >
                  <Card>
                    <Image
                      source={{ uri: evt.imageUrl }}
                      style={styles.cover}
                      contentFit="cover"
                      accessibilityLabel={`${evt.title} cover image`}
                    />
                    <CardContent style={styles.body}>
                      <View style={styles.badgeRow}>
                        <Badge variant={evt.isVirtual ? 'secondary' : 'outline'}>
                          {evt.isVirtual ? 'Virtual Session' : 'In-Person'}
                        </Badge>
                      </View>
                      <Text style={styles.title} maxFontSizeMultiplier={2}>
                        {evt.title}
                      </Text>
                      <View style={styles.metaRow}>
                        <Calendar size={14} color={colors.mutedForeground} />
                        <Text style={styles.metaText} maxFontSizeMultiplier={2}>
                          {formatDateTime(evt.eventDate)}
                        </Text>
                      </View>
                      <View style={styles.metaRow}>
                        <MapPin size={14} color={colors.mutedForeground} />
                        <Text style={styles.metaText} maxFontSizeMultiplier={2}>
                          {evt.locationOrLink}
                        </Text>
                      </View>
                    </CardContent>
                  </Card>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  stateWrap: { flex: 1, justifyContent: 'center' },
  container: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  contentColumn: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 14 },
  list: { gap: 14 },
  cardPressable: { minHeight: MIN_TAP },
  cover: { width: '100%', height: 148, backgroundColor: colors.muted },
  body: { paddingTop: 14, gap: 8 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  title: {
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 23,
    color: colors.foreground,
  },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  metaText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedForeground,
  },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})

