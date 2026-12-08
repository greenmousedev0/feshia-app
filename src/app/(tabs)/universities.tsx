import { useState } from 'react'
import { useRouter } from 'expo-router'
import { MapPin, Search } from 'lucide-react-native'
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useUniversities } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

const COUNTRIES = ['ALL', 'United Kingdom', 'United States', 'Canada', 'Germany', 'China', 'Russia']

export default function UniversitiesScreen() {
  const router = useRouter()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const [search, setSearch] = useState('')
  const [country, setCountry] = useState('ALL')

  const universitiesQuery = useUniversities({ search, country })

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.container}>
        <ScreenHeader
          eyebrow="Cached Global Directory"
          title="University Directory"
          description="Aggregated from Hipo, Univs, DEQAR & Edlink with source provenance."
        />

        <View style={styles.searchRow}>
          <Search size={16} color={colors.mutedForeground} style={styles.searchIcon} />
          <Input
            style={styles.searchInput}
            placeholder="Search universities, countries, or courses..."
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
          style={styles.chipsWrap}
        >
          {COUNTRIES.map((c) => {
            const active = country === c
            return (
              <Pressable
                key={c}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setCountry(c)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {c === 'ALL' ? 'All Countries' : c}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>

        {universitiesQuery.isLoading ? (
          <LoadingState label="Searching cached university directory..." />
        ) : (
          <FlatList
            data={universitiesQuery.data ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <EmptyState
                title="No matching universities"
                description="Try adjusting your country filter or search keywords."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => {
                      setSearch('')
                      setCountry('ALL')
                    }}
                  >
                    Reset Filters
                  </Button>
                }
              />
            }
            renderItem={({ item }) => (
              <Card>
                <CardContent style={styles.cardBody}>
                  <View style={styles.cardTop}>
                    <Badge variant="outline">{item.country}</Badge>
                    <Badge variant="secondary">{item.programmes.length} programmes</Badge>
                  </View>
                  <Text style={styles.uniName}>{item.name}</Text>
                  <View style={styles.locRow}>
                    <MapPin size={13} color={colors.mutedForeground} />
                    <Text style={styles.locText}>{item.stateProvince ?? item.country}</Text>
                  </View>
                  <Text style={styles.overview} numberOfLines={2}>
                    {item.overview ?? 'Institutional overview unavailable.'}
                  </Text>
                  <View style={styles.sourcesRow}>
                    {item.sources.map((s) => (
                      <Badge key={s.id} variant="default">
                        {s.provider}
                      </Badge>
                    ))}
                  </View>
                  <View style={styles.actions}>
                    <Button
                      size="sm"
                      variant="outline"
                      style={styles.flexBtn}
                      onPress={() => router.push(`/universities/${item.id}`)}
                    >
                      View University
                    </Button>
                    <Button
                      size="sm"
                      variant="accent"
                      style={styles.flexBtn}
                      onPress={() =>
                        openEnquiryModal({
                          source: 'UNIVERSITY_KNOW_MORE',
                          universityId: item.id,
                          universityName: item.name,
                          destinationCountry: item.country,
                        })
                      }
                    >
                      Know More
                    </Button>
                  </View>
                </CardContent>
              </Card>
            )}
          />
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  searchRow: { position: 'relative', justifyContent: 'center', marginBottom: 10 },
  searchIcon: { position: 'absolute', left: 12, zIndex: 1 },
  searchInput: { paddingLeft: 36 },
  chipsWrap: { maxHeight: 42, marginBottom: 12 },
  chipsRow: { gap: 8, alignItems: 'center' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.mutedForeground },
  chipTextActive: { color: '#FFFFFF' },
  listContent: { gap: 12, paddingBottom: 24 },
  cardBody: { paddingTop: 14, gap: 8 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  uniName: { fontSize: 16, fontWeight: '700', color: colors.foreground },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locText: { fontSize: 12, color: colors.mutedForeground },
  overview: { fontSize: 13, lineHeight: 18, color: colors.mutedForeground },
  sourcesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  flexBtn: { flex: 1 },
})
