import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useDestination } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

export default function DestinationDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const router = useRouter()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const destQuery = useDestination(slug ?? '')

  if (destQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading destination guide..." />
      </SafeAreaView>
    )
  }

  if (destQuery.isError || !destQuery.data) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.padded}>
          <ScreenHeader title="Destination" showBack />
          <EmptyState title="Destination Not Found" description="Could not load destination guide." />
        </View>
      </SafeAreaView>
    )
  }

  const { destination, universities } = destQuery.data
  const shortCountry = destination.country.split(' (')[0]

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader eyebrow="Destination Guide" title={destination.country} showBack />

        <Image source={{ uri: destination.imageUrl }} style={styles.heroImg} contentFit="cover" />

        <Card>
          <CardContent style={styles.body}>
            <Text style={styles.tagline}>{destination.tagline}</Text>
            <Text style={styles.desc}>{destination.description}</Text>
            <Button
              variant="accent"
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
            <FactRow label="Tuition Range" value={destination.tuitionInfo} />
            <FactRow label="Cost of Living" value={destination.costOfLiving} />
            <FactRow label="Education Structure" value={destination.educationStructure} />
            <FactRow label="Visa Guidance" value={destination.visaGuidance} />
          </CardContent>
        </Card>

        <Text style={styles.sectionTitle}>Universities in {shortCountry} ({universities.length})</Text>
        {universities.map((u) => (
          <Card key={u.id}>
            <CardContent style={styles.uniBody}>
              <View style={styles.uniTop}>
                <Text style={styles.uniName}>{u.name}</Text>
                <Badge variant="secondary">{u.programmes.length} courses</Badge>
              </View>
              <Button
                size="sm"
                variant="outline"
                onPress={() => router.push(`/universities/${u.id}`)}
              >
                View Institution
              </Button>
            </CardContent>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

function FactRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.factRow}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, padding: 16 },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  heroImg: { width: '100%', height: 170, borderRadius: radii.xl },
  body: { paddingTop: 14, gap: 10 },
  tagline: { fontSize: 14, fontWeight: '700', color: colors.accent },
  desc: { fontSize: 13.5, lineHeight: 20, color: colors.foreground },
  facts: { gap: 12 },
  factRow: { gap: 3, borderBottomWidth: 1, borderBottomColor: colors.muted, paddingBottom: 8 },
  factLabel: { fontSize: 11.5, fontWeight: '700', textTransform: 'uppercase', color: colors.mutedForeground },
  factValue: { fontSize: 13, lineHeight: 19, color: colors.foreground },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.foreground, marginTop: 4 },
  uniBody: { paddingTop: 14, gap: 10 },
  uniTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  uniName: { flex: 1, fontSize: 14.5, fontWeight: '700', color: colors.foreground },
})
