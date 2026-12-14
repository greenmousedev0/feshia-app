import { useRouter } from 'expo-router'
import { AlertTriangle, ExternalLink, MapPin, UserRoundCheck } from 'lucide-react-native'
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { DEFAULT_AI_DISCLAIMER, type AiDeepSearchResult } from '@/api/publicApi'
import type { University } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { formatDate } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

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

  const handleOpenSource = (url: string) => {
    if (url.startsWith('/')) {
      router.push(url as never)
      return
    }
    Linking.openURL(url).catch(() => {})
  }

  return (
    <View style={styles.results}>
      <View style={styles.disclaimer} accessibilityRole="text">
        <AlertTriangle size={16} color={colors.warning} />
        <Text style={styles.disclaimerText}>
          {result.disclaimer || DEFAULT_AI_DISCLAIMER}
        </Text>
      </View>

      <Card>
        <CardHeader>
          <CardTitle>AI Research Summary</CardTitle>
        </CardHeader>
        <CardContent style={styles.summaryContent}>
          <Text style={styles.summaryText}>
            {result.summary || 'No summary returned for this query.'}
          </Text>

          {result.sources.length > 0 ? (
            <View style={styles.sourcesBox}>
              <Text style={styles.sourcesTitle}>Source References</Text>
              {result.sources.map((s, idx) => (
                <Pressable
                  key={`${s.title}-${idx}`}
                  accessibilityRole="link"
                  accessibilityLabel={`Open source ${s.title}`}
                  onPress={() => handleOpenSource(s.url)}
                  style={({ pressed }) => [styles.sourceRow, pressed && styles.pressed]}
                >
                  <View style={styles.sourceTextCol}>
                    <Text style={styles.sourceName}>{s.title}</Text>
                    <Text style={styles.sourceDate}>
                      Synced {formatDate(s.retrievedAt)}
                    </Text>
                  </View>
                  <ExternalLink size={15} color={colors.accent} />
                </Pressable>
              ))}
            </View>
          ) : null}

          <Button
            variant="accent"
            fullWidth
            icon={<UserRoundCheck size={16} color={colors.accentForeground} />}
            accessibilityLabel="Talk to a FESHIA consultant"
            onPress={onTalkToConsultant}
          >
            Talk to a Consultant
          </Button>
        </CardContent>
      </Card>

      {result.destinations.length > 0 ? (
        <>
          <Text style={styles.sectionHeading}>
            Matched Destinations ({result.destinations.length})
          </Text>
          {result.destinations.map((dest) => (
            <Card key={dest.id}>
              <CardContent style={styles.uniBody}>
                <Text style={styles.uniTitle}>{dest.country}</Text>
                <Text style={styles.uniOverview} numberOfLines={2}>
                  {dest.tagline}
                </Text>
                <Button
                  size="sm"
                  variant="outline"
                  style={styles.touchBtn}
                  accessibilityLabel={`Explore ${dest.country} destination guide`}
                  onPress={() => router.push(`/destinations/${dest.slug}`)}
                >
                  View Destination Guide
                </Button>
              </CardContent>
            </Card>
          ))}
        </>
      ) : null}

      {result.programmes.length > 0 ? (
        <>
          <Text style={styles.sectionHeading}>
            Matched Programmes ({result.programmes.length})
          </Text>
          {result.programmes.map((prog) => (
            <Card key={prog.id}>
              <CardContent style={styles.uniBody}>
                <Text style={styles.uniTitle}>{prog.courseName}</Text>
                <Text style={styles.programmeLine}>
                  {prog.level ?? 'Programme'}
                  {prog.tuition ? ` · ${prog.tuition}` : ' · Tuition unavailable'}
                </Text>
              </CardContent>
            </Card>
          ))}
        </>
      ) : null}

      {result.universities.length > 0 ? (
        <Text style={styles.sectionHeading}>
          Matched Universities ({result.universities.length})
        </Text>
      ) : null}

      {result.universities.map((u) => {
        const leadProgramme = u.programmes[0]
        const locationLabel = u.stateProvince ? `${u.stateProvince} · ${u.country}` : u.country
        return (
          <Card key={u.id}>
            <CardContent style={styles.uniBody}>
              <View style={styles.uniTop}>
                <View style={styles.locRow}>
                  <MapPin size={14} color={colors.mutedForeground} />
                  <Text style={styles.locText} numberOfLines={2}>
                    {locationLabel}
                  </Text>
                </View>
                <Badge variant="secondary">{u.programmes.length} courses</Badge>
              </View>

              <Text style={styles.uniTitle}>{u.name}</Text>

              {leadProgramme ? (
                <Text style={styles.programmeLine} numberOfLines={2}>
                  {leadProgramme.courseName}
                  {leadProgramme.tuition
                    ? ` · ${leadProgramme.tuition}`
                    : ' · Tuition unavailable'}
                </Text>
              ) : null}

              {u.overview ? (
                <Text style={styles.uniOverview} numberOfLines={2}>
                  {u.overview}
                </Text>
              ) : null}

              <View style={styles.uniBtns}>
                <Button
                  size="sm"
                  variant="outline"
                  style={[styles.flexBtn, styles.touchBtn]}
                  accessibilityLabel={`View details for ${u.name}`}
                  onPress={() => router.push(`/universities/${u.id}`)}
                >
                  Details
                </Button>
                <Button
                  size="sm"
                  variant="accent"
                  style={[styles.flexBtn, styles.touchBtn]}
                  accessibilityLabel={`Enquire about ${u.name}`}
                  onPress={() => onKnowMore(u)}
                >
                  Know More
                </Button>
              </View>
            </CardContent>
          </Card>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  results: { gap: 14 },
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
  disclaimerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    color: colors.warning,
  },
  summaryContent: { gap: 14 },
  summaryText: { fontSize: 14, lineHeight: 21, color: colors.foreground },
  sourcesBox: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 4 },
  sourcesTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.foreground,
    marginBottom: 4,
  },
  sourceRow: {
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
  },
  sourceTextCol: { flex: 1, gap: 2 },
  sourceName: { fontSize: 13.5, fontWeight: '600', color: colors.accent, lineHeight: 18 },
  sourceDate: { fontSize: 12, color: colors.mutedForeground },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.foreground,
    lineHeight: 24,
    marginTop: 4,
  },
  uniBody: { paddingTop: 16, paddingBottom: 16, gap: 10 },
  uniTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  locRow: { flex: 1, minWidth: 140, flexDirection: 'row', alignItems: 'center', gap: 5 },
  locText: { flex: 1, fontSize: 12.5, fontWeight: '500', color: colors.mutedForeground },
  uniTitle: { fontSize: 16.5, fontWeight: '700', color: colors.foreground, lineHeight: 22 },
  programmeLine: { fontSize: 13, fontWeight: '600', lineHeight: 18.5, color: colors.foreground },
  uniOverview: { fontSize: 13.5, lineHeight: 19, color: colors.mutedForeground },
  uniBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  flexBtn: { flex: 1, minWidth: 120 },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})

