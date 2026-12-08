import { useState } from 'react'
import { useRouter } from 'expo-router'
import { CheckCircle2, Mail, Search, Users } from 'lucide-react-native'
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useCrmLeads, useCrmStats } from '@/api/crmApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SelectModal } from '@/components/ui/SelectModal'
import { StatCard } from '@/components/ui/StatCard'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { colors } from '@/theme/tokens'

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'ALL' },
  { label: 'New Lead', value: 'New Lead' },
  { label: 'Contact Attempted', value: 'Contact Attempted' },
  { label: 'Contacted', value: 'Contacted' },
  { label: 'Qualified', value: 'Qualified' },
  { label: 'Transferred to Application Admin', value: 'Transferred to Application Admin' },
]

export default function CrmDashboardScreen() {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('ALL')
  const statsQuery = useCrmStats()
  const leadsQuery = useCrmLeads({ search, status })

  return (
    <RoleGuard allowedRoles={['CUSTOMER_REP', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.container}>
          <ScreenHeader
            eyebrow="Customer Rep CRM"
            title="Leads & Enquiries"
            description="Qualify leads, send registration links, and transfer qualified prospects."
            showBack
          />

          {statsQuery.data ? (
            <View style={styles.statsRow}>
              <StatCard label="Total Leads" value={statsQuery.data.total} icon={Users} />
              <StatCard label="Qualified" value={statsQuery.data.qualified} icon={CheckCircle2} />
              <StatCard label="Registered" value={statsQuery.data.registered} icon={Mail} />
            </View>
          ) : null}

          <View style={styles.filters}>
            <View style={styles.searchWrap}>
              <Search size={15} color={colors.mutedForeground} style={styles.searchIcon} />
              <Input
                style={styles.searchInput}
                placeholder="Search name, email, reference..."
                value={search}
                onChangeText={setSearch}
              />
            </View>
            <SelectModal
              title="Filter by Lead Status"
              value={status}
              options={STATUS_OPTIONS}
              onValueChange={setStatus}
            />
          </View>

          {leadsQuery.isLoading ? (
            <LoadingState label="Loading CRM queue..." />
          ) : (
            <FlatList
              data={leadsQuery.data ?? []}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              ListEmptyComponent={
                <EmptyState title="No Matching Leads" description="Adjust your search or status filter." />
              }
              renderItem={({ item }) => (
                <Pressable onPress={() => router.push(`/workspace/crm/${item.id}`)}>
                  <Card>
                    <CardContent style={styles.cardBody}>
                      <View style={styles.topRow}>
                        <Badge variant="outline">{item.referenceNumber}</Badge>
                        <StatusBadge status={item.leadStatus} />
                      </View>
                      <Text style={styles.leadName}>{item.fullName}</Text>
                      <Text style={styles.leadMeta}>
                        {item.universityName ?? item.destinationCountry} · {item.programmeInterest}
                      </Text>
                      <View style={styles.bottomRow}>
                        <StatusBadge status={item.registrationStatus} />
                        <Text style={styles.sourceText}>{item.source}</Text>
                      </View>
                    </CardContent>
                  </Card>
                </Pressable>
              )}
            />
          )}
        </View>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  statsRow: { flexDirection: 'row', gap: 8 },
  filters: { gap: 8 },
  searchWrap: { position: 'relative', justifyContent: 'center' },
  searchIcon: { position: 'absolute', left: 12, zIndex: 1 },
  searchInput: { paddingLeft: 34 },
  list: { gap: 10, paddingBottom: 28 },
  cardBody: { paddingTop: 14, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  leadName: { fontSize: 15.5, fontWeight: '700', color: colors.foreground },
  leadMeta: { fontSize: 12.5, color: colors.mutedForeground },
  bottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sourceText: { fontSize: 11, fontWeight: '600', color: colors.mutedForeground },
})
