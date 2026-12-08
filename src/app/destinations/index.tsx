import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useDestinations } from '@/api/publicApi'
import { Card, CardContent } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { colors } from '@/theme/tokens'

export default function DestinationsIndexScreen() {
  const router = useRouter()
  const destQuery = useDestinations()

  if (destQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading study destinations..." />
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          eyebrow="Global Guides"
          title="Study Destinations"
          description="Explore tuition, cost of living, and visa pathways across FESHIA destinations."
          showBack
        />

        {(destQuery.data ?? []).map((dest) => (
          <Pressable key={dest.id} onPress={() => router.push(`/destinations/${dest.slug}`)}>
            <Card>
              <Image source={{ uri: dest.imageUrl }} style={styles.cover} contentFit="cover" />
              <CardContent style={styles.body}>
                <Text style={styles.country}>{dest.country}</Text>
                <Text style={styles.tagline}>{dest.tagline}</Text>
                <View style={styles.metaBox}>
                  <Text style={styles.metaLabel}>Tuition:</Text>
                  <Text style={styles.metaVal}>{dest.tuitionInfo}</Text>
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
  country: { fontSize: 17, fontWeight: '800', color: colors.foreground },
  tagline: { fontSize: 13, fontWeight: '600', color: colors.accent },
  metaBox: { marginTop: 4, gap: 2 },
  metaLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedForeground },
  metaVal: { fontSize: 12.5, color: colors.foreground },
})
