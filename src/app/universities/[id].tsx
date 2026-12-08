import { useLocalSearchParams } from 'expo-router'
import { ExternalLink, Globe, MapPin } from 'lucide-react-native'
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useUniversity } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDate } from '@/lib/utils'
import { useUiStore } from '@/store/uiStore'
import { colors } from '@/theme/tokens'

export default function UniversityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const uniQuery = useUniversity(id ?? '')

  if (uniQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading university details..." />
      </SafeAreaView>
    )
  }

  if (uniQuery.isError || !uniQuery.data) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.padded}>
          <ScreenHeader title="University" showBack />
          <EmptyState
            title="University Not Found"
            description="We could not locate this institution in the cached directory."
          />
        </View>
      </SafeAreaView>
    )
  }

  const uni = uniQuery.data

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader eyebrow={uni.country} title={uni.name} showBack />

        <Card>
          <CardContent style={styles.body}>
            <View style={styles.metaRow}>
              <MapPin size={14} color={colors.mutedForeground} />
              <Text style={styles.metaText}>{uni.stateProvince ?? uni.country}</Text>
            </View>
            {uni.website ? (
              <View style={styles.metaRow}>
                <Globe size={14} color={colors.accent} />
                <Text
                  style={styles.linkText}
                  onPress={() => Linking.openURL(uni.website!)}
                >
                  {uni.website}
                </Text>
                <ExternalLink size={12} color={colors.accent} />
              </View>
            ) : null}
            <Text style={styles.overview}>
              {uni.overview ?? 'Institutional overview unavailable in cached records.'}
            </Text>
            <Button
              variant="accent"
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
            {uni.programmes.map((prog) => (
              <View key={prog.id} style={styles.progBox}>
                <View style={styles.progTop}>
                  <Text style={styles.progName}>{prog.courseName}</Text>
                  <Badge variant="secondary">{prog.level}</Badge>
                </View>
                <Text style={styles.progMeta}>
                  Tuition: {prog.tuition ?? 'Unavailable — confirm with consultant'}
                </Text>
                <Text style={styles.progMeta}>
                  Intakes: {prog.intakes ?? 'Unavailable'}
                </Text>
                <Text style={styles.progReq}>
                  Requirements: {prog.requirements ?? 'Unavailable'}
                </Text>
                <Button
                  size="sm"
                  variant="outline"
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
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Source Provenance</CardTitle>
          </CardHeader>
          <CardContent style={styles.srcList}>
            {uni.sources.map((src) => (
              <View key={src.id} style={styles.srcRow}>
                <Badge variant="outline">{src.provider}</Badge>
                <Text style={styles.srcDate}>Last synced {formatDate(src.lastSyncedAt)}</Text>
              </View>
            ))}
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
  body: { paddingTop: 14, gap: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 13, color: colors.mutedForeground },
  linkText: { fontSize: 13, fontWeight: '600', color: colors.accent },
  overview: { fontSize: 13.5, lineHeight: 20, color: colors.foreground },
  progList: { gap: 12 },
  progBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    gap: 6,
  },
  progTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  progName: { flex: 1, fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  progMeta: { fontSize: 12.5, color: colors.foreground },
  progReq: { fontSize: 12, lineHeight: 17, color: colors.mutedForeground },
  srcList: { gap: 8 },
  srcRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  srcDate: { fontSize: 12, color: colors.mutedForeground },
})
