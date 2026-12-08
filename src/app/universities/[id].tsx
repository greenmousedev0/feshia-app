import { useLocalSearchParams } from 'expo-router'
import { ExternalLink, Globe, MapPin } from 'lucide-react-native'
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useUniversity } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDate } from '@/lib/utils'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function UniversityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const uniQuery = useUniversity(id ?? '')

  if (uniQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <LoadingState label="Loading university details..." />
      </SafeAreaView>
    )
  }

  if (uniQuery.isError || !uniQuery.data) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.padded}>
          <ScreenHeader title="University" showBack />
          <View style={styles.stateWrap}>
            <EmptyState
              title="University Not Found"
              description="We could not locate this institution in the cached directory."
              action={
                uniQuery.isError ? (
                  <Button
                    variant="accent"
                    size="sm"
                    style={styles.touchBtn}
                    accessibilityLabel="Retry loading university details"
                    onPress={() => uniQuery.refetch()}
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

  const uni = uniQuery.data
  const locationLabel = uni.stateProvince ? `${uni.stateProvince} · ${uni.country}` : uni.country

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.contentColumn}>
          <ScreenHeader title={uni.name} showBack />

          <Card>
            <CardContent style={styles.body}>
              <View style={styles.headerMetaRow}>
                <View style={styles.metaRow}>
                  <MapPin size={15} color={colors.mutedForeground} />
                  <Text style={styles.metaText} maxFontSizeMultiplier={2}>
                    {locationLabel}
                  </Text>
                </View>
                <Badge variant="secondary">
                  {uni.programmes.length} {uni.programmes.length === 1 ? 'course' : 'courses'}
                </Badge>
              </View>

              {uni.website ? (
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`Open official website for ${uni.name}`}
                  style={({ pressed }) => [styles.websiteRow, pressed && styles.pressed]}
                  onPress={() => Linking.openURL(uni.website!)}
                >
                  <Globe size={15} color={colors.secondaryForeground} />
                  <Text style={styles.linkText} maxFontSizeMultiplier={2}>
                    {uni.website}
                  </Text>
                  <ExternalLink size={14} color={colors.secondaryForeground} />
                </Pressable>
              ) : null}

              <Text style={styles.overview} maxFontSizeMultiplier={2}>
                {uni.overview ?? 'Institutional overview unavailable in cached records.'}
              </Text>

              <Button
                variant="accent"
                fullWidth
                accessibilityLabel={`Know more or request advisory for ${uni.name}`}
                onPress={() =>
                  openEnquiryModal({
                    source: 'UNIVERSITY_KNOW_MORE',
                    universityId: uni.id,
                    universityName: uni.name,
                    destinationCountry: uni.country,
                  })
                }
              >
                Know More / Request Advisory
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Programmes ({uni.programmes.length})</CardTitle>
            </CardHeader>
            <CardContent style={styles.progList}>
              {uni.programmes.length === 0 ? (
                <Text style={styles.emptySectionText} maxFontSizeMultiplier={2}>
                  No cached programmes listed for this institution yet. Use Know More above to check intake options with an advisor.
                </Text>
              ) : (
                uni.programmes.map((prog) => (
                  <View key={prog.id} style={styles.progBox}>
                    <View style={styles.progTop}>
                      <Text style={styles.progName} maxFontSizeMultiplier={2}>
                        {prog.courseName}
                      </Text>
                      <Badge variant="secondary">{prog.level}</Badge>
                    </View>

                    <View style={styles.factGrid}>
                      <View style={styles.factRow}>
                        <Text style={styles.factLabel} maxFontSizeMultiplier={2}>
                          Tuition
                        </Text>
                        <Text style={styles.factValue} maxFontSizeMultiplier={2}>
                          {prog.tuition ?? 'Unavailable — confirm with consultant'}
                        </Text>
                      </View>
                      <View style={styles.factRow}>
                        <Text style={styles.factLabel} maxFontSizeMultiplier={2}>
                          Intakes
                        </Text>
                        <Text style={styles.factValue} maxFontSizeMultiplier={2}>
                          {prog.intakes ?? 'Unavailable'}
                        </Text>
                      </View>
                      <View style={styles.factRow}>
                        <Text style={styles.factLabel} maxFontSizeMultiplier={2}>
                          Requirements
                        </Text>
                        <Text style={styles.factReq} maxFontSizeMultiplier={2}>
                          {prog.requirements ?? 'Unavailable'}
                        </Text>
                      </View>
                    </View>

                    <Button
                      size="sm"
                      variant="outline"
                      fullWidth
                      style={styles.touchBtn}
                      accessibilityLabel={`Enquire about ${prog.courseName}`}
                      onPress={() =>
                        openEnquiryModal({
                          source: 'UNIVERSITY_KNOW_MORE',
                          universityId: uni.id,
                          universityName: uni.name,
                          destinationCountry: uni.country,
                          programmeInterest: prog.courseName,
                        })
                      }
                    >
                      Enquire About This Programme
                    </Button>
                  </View>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Source Provenance</CardTitle>
            </CardHeader>
            <CardContent style={styles.srcList}>
              {uni.sources.length === 0 ? (
                <Text style={styles.emptySectionText} maxFontSizeMultiplier={2}>
                  No external directory sync records attached.
                </Text>
              ) : (
                uni.sources.map((src, index) => (
                  <View
                    key={src.id}
                    style={[
                      styles.srcRow,
                      index < uni.sources.length - 1 && styles.srcDivider,
                    ]}
                  >
                    <Badge variant="outline">{src.provider}</Badge>
                    <Text style={styles.srcDate} maxFontSizeMultiplier={2}>
                      Last synced {formatDate(src.lastSyncedAt)}
                    </Text>
                  </View>
                ))
              )}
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
  body: { paddingTop: 18, gap: 12 },
  headerMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  metaText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: colors.mutedForeground,
    flexShrink: 1,
  },
  websiteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: MIN_TAP,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  linkText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  overview: {
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.foreground,
  },
  progList: { gap: 12 },
  progBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 10,
  },
  progTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  progName: {
    flex: 1,
    minWidth: 180,
    fontSize: 15.5,
    fontWeight: '700',
    lineHeight: 21,
    color: colors.foreground,
  },
  factGrid: { gap: 6 },
  factRow: { gap: 2 },
  factLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mutedForeground,
  },
  factValue: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.foreground,
  },
  factReq: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedForeground,
  },
  srcList: { gap: 10 },
  srcRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  srcDivider: {
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  srcDate: { fontSize: 12.5, color: colors.mutedForeground },
  emptySectionText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.mutedForeground,
  },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})

