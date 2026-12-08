import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { Calendar, MapPin } from 'lucide-react-native'
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicEvent } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDateTime } from '@/lib/utils'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const eventQuery = usePublicEvent(id ?? '')

  if (eventQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <LoadingState label="Loading event details..." />
      </SafeAreaView>
    )
  }

  if (eventQuery.isError || !eventQuery.data) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.padded}>
          <ScreenHeader title="Event" showBack />
          <View style={styles.stateWrap}>
            <EmptyState
              title="Event Not Found"
              description="This event could not be loaded right now."
              action={
                eventQuery.isError ? (
                  <Button
                    variant="accent"
                    size="sm"
                    style={styles.touchBtn}
                    accessibilityLabel="Retry loading event"
                    onPress={() => eventQuery.refetch()}
                  >
                    Retry
                  </Button>
                ) : undefined
              }
            />
          </View>
        </View>
      </SafeAreaView>
    )
  }

  const evt = eventQuery.data

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.contentColumn}>
          <ScreenHeader title={evt.title} showBack />

          <Image
            source={{ uri: evt.imageUrl }}
            style={styles.cover}
            contentFit="cover"
            accessibilityLabel={`${evt.title} cover image`}
          />

          <Card>
            <CardContent style={styles.body}>
              <View style={styles.badgeRow}>
                <Badge variant={evt.isVirtual ? 'secondary' : 'outline'}>
                  {evt.isVirtual ? 'Virtual Event' : 'In-Person Event'}
                </Badge>
              </View>

              <View style={styles.metaBox}>
                <View style={styles.metaRow}>
                  <Calendar size={15} color={colors.mutedForeground} />
                  <View style={styles.metaTextWrap}>
                    <Text style={styles.metaLabel} maxFontSizeMultiplier={2}>
                      Date & Time
                    </Text>
                    <Text style={styles.metaText} maxFontSizeMultiplier={2}>
                      {formatDateTime(evt.eventDate)}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaDivider} />

                <View style={styles.metaRow}>
                  <MapPin size={15} color={colors.mutedForeground} />
                  <View style={styles.metaTextWrap}>
                    <Text style={styles.metaLabel} maxFontSizeMultiplier={2}>
                      {evt.isVirtual ? 'Session Link / Platform' : 'Venue'}
                    </Text>
                    <Text style={styles.metaText} maxFontSizeMultiplier={2}>
                      {evt.locationOrLink}
                    </Text>
                  </View>
                </View>
              </View>

              <Text style={styles.desc} maxFontSizeMultiplier={2}>
                {evt.description}
              </Text>

              <Button
                variant="accent"
                fullWidth
                accessibilityLabel={`Reserve seat or ask advisor about ${evt.title}`}
                onPress={() =>
                  openEnquiryModal({
                    source: 'TALK_TO_CONSULTANT',
                    programmeInterest: evt.title,
                  })
                }
              >
                Reserve Seat / Ask Advisor
              </Button>
            </CardContent>
          </Card>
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
  contentColumn: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 16 },
  cover: {
    width: '100%',
    height: 190,
    borderRadius: radii.xl,
    backgroundColor: colors.muted,
  },
  body: { paddingTop: 18, gap: 14 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    gap: 10,
  },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  metaTextWrap: { flex: 1, gap: 2 },
  metaLabel: { fontSize: 12, fontWeight: '700', color: colors.mutedForeground },
  metaText: { fontSize: 13.5, lineHeight: 19, color: colors.foreground },
  metaDivider: { height: 1, backgroundColor: colors.border },
  desc: { fontSize: 14.5, lineHeight: 22, color: colors.foreground },
  touchBtn: { minHeight: MIN_TAP },
})

