import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { Calendar, MapPin } from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicEvents } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDateTime } from '@/lib/utils'
import { colors } from '@/theme/tokens'

export default function EventsIndexScreen() {
  const router = useRouter()
  const eventsQuery = usePublicEvents()

  if (eventsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading events..." />
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          eyebrow="Webinars & Fairs"
          title="Events"
          description="Join FESHIA admissions webinars, university fairs, and visa workshops."
          showBack
        />

        {(eventsQuery.data ?? []).map((evt) => (
          <Pressable key={evt.id} onPress={() => router.push(`/events/${evt.id}`)}>
            <Card>
              <Image source={{ uri: evt.imageUrl }} style={styles.cover} contentFit="cover" />
              <CardContent style={styles.body}>
                <Badge variant={evt.isVirtual ? 'accent' : 'outline'}>
                  {evt.isVirtual ? 'Virtual Session' : 'In-Person'}
                </Badge>
                <Text style={styles.title}>{evt.title}</Text>
                <View style={styles.metaRow}>
                  <Calendar size={13} color={colors.mutedForeground} />
                  <Text style={styles.metaText}>{formatDateTime(evt.eventDate)}</Text>
                </View>
                <View style={styles.metaRow}>
                  <MapPin size={13} color={colors.mutedForeground} />
                  <Text style={styles.metaText}>{evt.locationOrLink}</Text>
                </View>
              </CardContent>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 32, gap: 14 },
  cover: { width: '100%', height: 140 },
  body: { paddingTop: 12, gap: 6 },
  title: { fontSize: 16, fontWeight: '800', color: colors.foreground },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 12.5, color: colors.mutedForeground },
})
