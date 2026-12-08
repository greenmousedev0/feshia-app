import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { ChevronRight } from 'lucide-react-native'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useDestinations } from '@/api/publicApi'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function DestinationsIndexScreen() {
  const router = useRouter()
  const destQuery = useDestinations()

  if (destQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <LoadingState label="Loading study destinations..." />
      </SafeAreaView>
    )
  }

  if (destQuery.isError) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.padded}>
          <ScreenHeader title="Study Destinations" showBack />
          <View style={styles.stateWrap}>
            <EmptyState
              title="Unable to load study destinations"
              description="We could not reach the destination guides right now. Please try again."
              action={
                <Button
                  variant="accent"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading study destinations"
                  onPress={() => destQuery.refetch()}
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

  const destinations = destQuery.data ?? []

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.contentColumn}>
          <ScreenHeader
            title="Study Destinations"
            description="Explore tuition, cost of living, and visa pathways across FESHIA destinations."
            showBack
          />

          {destinations.length === 0 ? (
            <EmptyState
              title="No study destinations available"
              description="Published destination guides will appear here once synced."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Refresh study destinations"
                  onPress={() => destQuery.refetch()}
                >
                  Refresh
                </Button>
              }
            />
          ) : (
            <View style={styles.list}>
              {destinations.map((dest) => (
                <Pressable
                  key={dest.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Explore ${dest.country} study destination`}
                  style={({ pressed }) => [styles.cardPressable, pressed && styles.pressed]}
                  onPress={() => router.push(`/destinations/${dest.slug}`)}
                >
                  <Card>
                    <Image
                      source={{ uri: dest.imageUrl }}
                      style={styles.cover}
                      contentFit="cover"
                      accessibilityLabel={`${dest.country} destination cover`}
                    />
                    <CardContent style={styles.body}>
                      <View style={styles.titleRow}>
                        <Text style={styles.country} maxFontSizeMultiplier={2}>
                          {dest.country}
                        </Text>
                        <ChevronRight size={18} color={colors.mutedForeground} />
                      </View>
                      <Text style={styles.tagline} maxFontSizeMultiplier={2}>
                        {dest.tagline}
                      </Text>
                      <View style={styles.metaBox}>
                        <Text style={styles.metaLabel} maxFontSizeMultiplier={2}>
                          Tuition Range
                        </Text>
                        <Text style={styles.metaVal} maxFontSizeMultiplier={2}>
                          {dest.tuitionInfo}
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  country: {
    flex: 1,
    fontSize: 17.5,
    fontWeight: '800',
    lineHeight: 23,
    color: colors.foreground,
  },
  tagline: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
    color: colors.secondaryForeground,
  },
  metaBox: {
    marginTop: 2,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 10,
    gap: 3,
  },
  metaLabel: { fontSize: 12, fontWeight: '700', color: colors.mutedForeground },
  metaVal: { fontSize: 13, lineHeight: 19, color: colors.foreground },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})

