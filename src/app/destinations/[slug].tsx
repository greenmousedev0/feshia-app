import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { MapPin } from 'lucide-react-native'
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useDestination } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function DestinationDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const router = useRouter()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const destQuery = useDestination(slug ?? '')

  if (destQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <LoadingState label="Loading destination guide..." />
      </SafeAreaView>
    )
  }

  if (destQuery.isError || !destQuery.data) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.padded}>
          <ScreenHeader title="Destination" showBack />
          <View style={styles.stateWrap}>
            <EmptyState
              title="Destination Not Found"
              description="Could not load this destination guide right now."
              action={
                destQuery.isError ? (
                  <Button
                    variant="accent"
                    size="sm"
                    style={styles.touchBtn}
                    accessibilityLabel="Retry loading destination guide"
                    onPress={() => destQuery.refetch()}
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

  const { destination, universities } = destQuery.data
  const shortCountry = destination.country.split(' (')[0]

  const facts = [
    { label: 'Tuition Range', value: destination.tuitionInfo },
    { label: 'Cost of Living', value: destination.costOfLiving },
    { label: 'Education Structure', value: destination.educationStructure },
    { label: 'Visa Guidance', value: destination.visaGuidance },
  ]

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.contentColumn}>
          <ScreenHeader title={destination.country} showBack />

          <Image
            source={{ uri: destination.imageUrl }}
            style={styles.heroImg}
            contentFit="cover"
            accessibilityLabel={`${destination.country} destination banner`}
          />

          <Card>
            <CardContent style={styles.body}>
              <Text style={styles.tagline} maxFontSizeMultiplier={2}>
                {destination.tagline}
              </Text>
              <Text style={styles.desc} maxFontSizeMultiplier={2}>
                {destination.description}
              </Text>
              <Button
                variant="accent"
                fullWidth
                accessibilityLabel={`Enquire about studying in ${shortCountry}`}
                onPress={() =>
                  openEnquiryModal({
                    source: 'DESTINATION_PAGE',
                    destinationCountry: shortCountry,
                  })
                }
              >
                {`Enquire About Studying in ${shortCountry}`}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Key Facts & Visa Guidance</CardTitle>
            </CardHeader>
            <CardContent style={styles.facts}>
              {facts.map((fact, index) => (
                <FactRow
                  key={fact.label}
                  label={fact.label}
                  value={fact.value}
                  isLast={index === facts.length - 1}
                />
              ))}
            </CardContent>
          </Card>

          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle} maxFontSizeMultiplier={2}>
              Universities in {shortCountry} ({universities.length})
            </Text>

            {universities.length === 0 ? (
              <EmptyState
                title={`No cached universities in ${shortCountry}`}
                description="Use the enquiry button above to get matched with partner institutions."
              />
            ) : (
              <View style={styles.uniList}>
                {universities.map((u) => (
                  <Card key={u.id}>
                    <CardContent style={styles.uniBody}>
                      <View style={styles.uniTop}>
                        <Text style={styles.uniName} maxFontSizeMultiplier={2}>
                          {u.name}
                        </Text>
                        <Badge variant="secondary">
                          {u.programmes.length} {u.programmes.length === 1 ? 'course' : 'courses'}
                        </Badge>
                      </View>
                      {u.stateProvince ? (
                        <View style={styles.locRow}>
                          <MapPin size={14} color={colors.mutedForeground} />
                          <Text style={styles.locText} maxFontSizeMultiplier={2}>
                            {u.stateProvince}
                          </Text>
                        </View>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        fullWidth
                        style={styles.touchBtn}
                        accessibilityLabel={`View institution details for ${u.name}`}
                        onPress={() => router.push(`/universities/${u.id}`)}
                      >
                        View Institution
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

function FactRow({ label, value, isLast }: { label: string; value: string; isLast: boolean }) {
  return (
    <View style={[styles.factRow, !isLast && styles.factDivider]}>
      <Text style={styles.factLabel} maxFontSizeMultiplier={2}>
        {label}
      </Text>
      <Text style={styles.factValue} maxFontSizeMultiplier={2}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  stateWrap: { flex: 1, justifyContent: 'center' },
  container: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  contentColumn: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 16 },
  heroImg: {
    width: '100%',
    height: 184,
    borderRadius: radii.xl,
    backgroundColor: colors.muted,
  },
  body: { paddingTop: 18, gap: 12 },
  tagline: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
    color: colors.secondaryForeground,
  },
  desc: {
    fontSize: 15,
    lineHeight: 23,
    color: colors.foreground,
  },
  facts: { gap: 12 },
  factRow: { gap: 4 },
  factDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 12,
  },
  factLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.mutedForeground,
  },
  factValue: {
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.foreground,
  },
  sectionBlock: { gap: 12, marginTop: 4 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 24,
    color: colors.foreground,
  },
  uniList: { gap: 12 },
  uniBody: { paddingTop: 16, gap: 10 },
  uniTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  uniName: {
    flex: 1,
    minWidth: 180,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    color: colors.foreground,
  },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  locText: {
    flex: 1,
    fontSize: 13,
    color: colors.mutedForeground,
  },
  touchBtn: { minHeight: MIN_TAP },
})

