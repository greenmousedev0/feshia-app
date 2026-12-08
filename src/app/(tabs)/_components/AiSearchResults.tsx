import { useRouter } from 'expo-router'
import { AlertTriangle, UserRoundCheck } from 'lucide-react-native'
import { StyleSheet, Text, View } from 'react-native'
import type { AiDeepSearchResult } from '@/api/publicApi'
import type { University } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { formatDate } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

export function AiSearchResults({
  result,
  onTalkToConsultant,
  onKnowMore,
}: {
  result: AiDeepSearchResult
  onTalkToConsultant: () => void
  onKnowMore: (uni: University) => void
}) {
  const router = useRouter()

  return (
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
            fullWidth
            icon={<UserRoundCheck size={16} color="#FFFFFF" />}
            onPress={onTalkToConsultant}
          >
            Talk to a Consultant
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
                Details
              </Button>
              <Button size="sm" variant="accent" style={styles.flexBtn} onPress={() => onKnowMore(u)}>
                Know More
              </Button>
            </View>
          </CardContent>
        </Card>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  results: { gap: 16 },
  disclaimer: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radii.lg,
    padding: 14,
  },
  disclaimerText: { flex: 1, fontSize: 12.5, lineHeight: 18, color: colors.warning },
  summaryContent: { gap: 16 },
  summaryText: { fontSize: 14, lineHeight: 21, color: colors.foreground },
  sourcesBox: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 6 },
  sourcesTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: colors.mutedForeground,
  },
  sourceRow: { gap: 2 },
  sourceName: { fontSize: 13, fontWeight: '600', color: colors.accent },
  sourceDate: { fontSize: 11.5, color: colors.mutedForeground },
  uniBody: { paddingTop: 18, gap: 10 },
  uniTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  uniTitle: { flex: 1, fontSize: 15.5, fontWeight: '700', color: colors.foreground },
  uniOverview: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
  uniBtns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  flexBtn: { flex: 1 },
})
