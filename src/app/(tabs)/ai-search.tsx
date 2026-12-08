import { useState } from 'react'
import { useRouter } from 'expo-router'
import { AlertTriangle, Sparkles, UserRoundCheck } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAiDeepSearch, type AiDeepSearchResult } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { TextArea } from '@/components/ui/Input'
import { SelectModal } from '@/components/ui/SelectModal'
import { ScreenHeader } from '@/components/ui/StateViews'
import { formatDate } from '@/lib/utils'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

const COUNTRY_FILTER_OPTIONS = [
  { label: 'All Countries', value: 'ALL' },
  { label: 'United Kingdom', value: 'United Kingdom' },
  { label: 'United States', value: 'United States' },
  { label: 'Canada', value: 'Canada' },
  { label: 'Germany', value: 'Germany' },
  { label: 'China', value: 'China' },
  { label: 'Russia', value: 'Russia' },
]

export default function AiSearchScreen() {
  const router = useRouter()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const [query, setQuery] = useState(
    'MSc Data Science universities in UK or Canada with WAEC/IELTS info',
  )
  const [country, setCountry] = useState('ALL')
  const [result, setResult] = useState<AiDeepSearchResult | null>(null)
  const searchMutation = useAiDeepSearch()

  const handleSearch = async () => {
    if (!query.trim()) return
    const res = await searchMutation.mutateAsync({ query, country })
    setResult(res)
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          eyebrow="AI Research Assistant"
          title="AI Deep Search"
          description="Ask natural-language questions about universities, programmes, tuition, and visa pathways."
        />

        <Card>
          <CardContent style={styles.formCard}>
            <FormField label="Your Study Abroad Question">
              <TextArea
                value={query}
                onChangeText={setQuery}
                placeholder="e.g. Tuition-free Master's in Informatics in Germany..."
              />
            </FormField>

            <FormField label="Filter by Destination">
              <SelectModal
                title="Target Destination"
                value={country}
                options={COUNTRY_FILTER_OPTIONS}
                onValueChange={setCountry}
              />
            </FormField>

            <Button
              variant="accent"
              loading={searchMutation.isPending}
              onPress={handleSearch}
            >
              <Sparkles size={16} color="#FFFFFF" />
              <Text style={styles.btnText}>Run Deep Search</Text>
            </Button>
          </CardContent>
        </Card>

        {result ? (
          <View style={styles.results}>
            <View style={styles.disclaimer}>
              <AlertTriangle size={16} color={colors.warning} />
              <Text style={styles.disclaimerText}>{result.disclaimer}</Text>
            </View>

            <Card>
              <CardHeader>
                <CardTitle>AI Research Summary</CardTitle>
              </CardHeader>
              <CardContent style={styles.summaryContent}>
                <Text style={styles.summaryText}>{result.summary}</Text>

                <View style={styles.sourcesBox}>
                  <Text style={styles.sourcesTitle}>Source References</Text>
                  {result.sources.map((s) => (
                    <View key={s.title} style={styles.sourceRow}>
                      <Text style={styles.sourceName}>{s.title}</Text>
                      <Text style={styles.sourceDate}>Synced {formatDate(s.retrievedAt)}</Text>
                    </View>
                  ))}
                </View>

                <Button
                  variant="accent"
                  onPress={() =>
                    openEnquiryModal({
                      source: 'AI_SEARCH',
                      destinationCountry: country === 'ALL' ? '' : country,
                    })
                  }
                >
                  <UserRoundCheck size={16} color="#FFFFFF" />
                  <Text style={styles.btnText}>Talk to a Consultant</Text>
                </Button>
              </CardContent>
            </Card>

            {result.universities.map((u) => (
              <Card key={u.id}>
                <CardContent style={styles.uniBody}>
                  <View style={styles.uniTop}>
                    <Text style={styles.uniTitle}>{u.name}</Text>
                    <Badge variant="outline">{u.country}</Badge>
                  </View>
                  <Text style={styles.uniOverview} numberOfLines={2}>
                    {u.overview ?? 'Overview unavailable.'}
                  </Text>
                  <View style={styles.uniBtns}>
                    <Button
                      size="sm"
                      variant="outline"
                      style={styles.flexBtn}
                      onPress={() => router.push(`/universities/${u.id}`)}
                    >
                      View University
                    </Button>
                    <Button
                      size="sm"
                      variant="accent"
                      style={styles.flexBtn}
                      onPress={() =>
                        openEnquiryModal({
                          source: 'AI_SEARCH',
                          universityId: u.id,
                          universityName: u.name,
                          destinationCountry: u.country,
                        })
                      }
                    >
                      Know More
                    </Button>
                  </View>
                </CardContent>
              </Card>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  formCard: { paddingTop: 14, gap: 14 },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  results: { gap: 14 },
  disclaimer: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radii.lg,
    padding: 12,
  },
  disclaimerText: { flex: 1, fontSize: 12, lineHeight: 17, color: colors.warning },
  summaryContent: { gap: 14 },
  summaryText: { fontSize: 13.5, lineHeight: 20, color: colors.foreground },
  sourcesBox: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 6 },
  sourcesTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: colors.mutedForeground,
  },
  sourceRow: { gap: 2 },
  sourceName: { fontSize: 12.5, fontWeight: '600', color: colors.accent },
  sourceDate: { fontSize: 11, color: colors.mutedForeground },
  uniBody: { paddingTop: 14, gap: 8 },
  uniTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  uniTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.foreground },
  uniOverview: { fontSize: 12.5, lineHeight: 18, color: colors.mutedForeground },
  uniBtns: { flexDirection: 'row', gap: 8, marginTop: 4 },
  flexBtn: { flex: 1 },
})
