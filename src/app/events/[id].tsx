import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { Calendar, MapPin } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicEvent } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDateTime } from '@/lib/utils'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const eventQuery = usePublicEvent(id ?? '')

  if (eventQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading event details..." />
      </SafeAreaView>
    )
  }

  if (eventQuery.isError || !eventQuery.data) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.padded}>
          <ScreenHeader title="Event" showBack />
          <EmptyState title="Event Not Found" description="This event could not be loaded." />
        </View>
      </SafeAreaView>
    )
  }

  const evt = eventQuery.data

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader eyebrow="FESHIA Event" title={evt.title} showBack />
        <Image source={{ uri: evt.imageUrl }} style={styles.cover} contentFit="cover" />
        <Card>
          <CardContent style={styles.body}>
            <Badge variant={evt.isVirtual ? 'accent' : 'outline'}>
              {evt.isVirtual ? 'Virtual Event' : 'In-Person Event'}
            </Badge>
            <View style={styles.metaRow}>
              <Calendar size={14} color={colors.mutedForeground} />
              <Text style={styles.metaText}>{formatDateTime(evt.eventDate)}</Text>
            </View>
            <View style={styles.metaRow}>
              <MapPin size={14} color={colors.mutedForeground} />
              <Text style={styles.metaText}>{evt.locationOrLink}</Text>
            </View>
            <Text style={styles.desc}>{evt.description}</Text>
            <Button
              variant="accent"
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
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, padding: 16 },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  cover: { width: '100%', height: 180, borderRadius: radii.xl },
  body: { paddingTop: 14, gap: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 13, color: colors.foreground },
  desc: { fontSize: 13.5, lineHeight: 20, color: colors.mutedForeground },
})
