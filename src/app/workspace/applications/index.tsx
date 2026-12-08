import { useState } from 'react'
import { useRouter } from 'expo-router'
import { CheckCircle2, Clock, FolderCheck, Inbox } from 'lucide-react-native'
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useAcceptHandover,
  useApplicationsList,
  useApplicationsStats,
} from '@/api/applicationsApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { StatCard } from '@/components/ui/StatCard'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

export default function ApplicationsDashboardScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const statsQuery = useApplicationsStats()
  const listQuery = useApplicationsList({ search })
  const acceptMutation = useAcceptHandover()

  return (
    <RoleGuard allowedRoles={['APPLICATION_ADMIN', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader
            eyebrow="Application Processing"
            title="Admissions Workspace"
            description="Accept pending handovers and track off-platform university application stages."
            showBack
          />

          {statsQuery.data ? (
            <View style={styles.statsGrid}>
              <StatCard label="Pending Handovers" value={statsQuery.data.pendingHandovers} icon={Inbox} />
              <StatCard label="Active Processing" value={statsQuery.data.activeProcessing} icon={Clock} />
              <StatCard label="Accepted" value={statsQuery.data.acceptedHandovers} icon={FolderCheck} />
              <StatCard label="Completed" value={statsQuery.data.completed} icon={CheckCircle2} />
            </View>
          ) : null}

          <Input
            placeholder="Search student, reference, or university..."
            value={search}
            onChangeText={setSearch}
          />

          {listQuery.isLoading ? (
            <LoadingState label="Loading applications..." />
          ) : (
            <>
              {(listQuery.data?.pendingTransfers ?? []).length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Pending Handovers</CardTitle>
                  </CardHeader>
                  <CardContent style={styles.list}>
                    {listQuery.data!.pendingTransfers.map(({ transfer, enquiry }) => (
                      <View key={transfer.id} style={styles.box}>
                        <View style={styles.topRow}>
                          <Badge variant="warning">{enquiry.referenceNumber}</Badge>
                          <Text style={styles.fromText}>From {transfer.fromRepName}</Text>
                        </View>
                        <Text style={styles.name}>{enquiry.fullName}</Text>
                        <Text style={styles.sub}>
                          {enquiry.universityName ?? enquiry.destinationCountry}
                        </Text>
                        <Text style={styles.notes}>{transfer.handoverNotes}</Text>
                        <Button
                          size="sm"
                          variant="accent"
                          loading={acceptMutation.isPending}
                          onPress={async () => {
                            if (!user) return
                            await acceptMutation.mutateAsync({
                              transferId: transfer.id,
                              adminId: user.id,
                              adminName: user.name,
                            })
                            Alert.alert('Accepted', `Ownership accepted for ${enquiry.fullName}.`)
                          }}
                        >
                          Accept Ownership
                        </Button>
                      </View>
                    ))}
                  </CardContent>
                </Card>
              ) : null}

              <Card>
                <CardHeader>
                  <CardTitle>Active Application Records</CardTitle>
                </CardHeader>
                <CardContent style={styles.list}>
                  {(listQuery.data?.records ?? []).map(({ application, enquiry }) => (
                    <Pressable
                      key={application.id}
                      style={styles.box}
                      onPress={() => router.push(`/workspace/applications/${application.id}`)}
                    >
                      <View style={styles.topRow}>
                        <Badge variant="outline">{enquiry.referenceNumber}</Badge>
                        <StatusBadge status={application.processingStatus} />
                      </View>
                      <Text style={styles.name}>{enquiry.fullName}</Text>
                      <Text style={styles.sub}>
                        {enquiry.universityName ?? enquiry.destinationCountry} · {enquiry.programmeInterest}
                      </Text>
                    </Pressable>
                  ))}
                </CardContent>
              </Card>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  list: { gap: 10 },
  box: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  fromText: { fontSize: 11.5, color: colors.mutedForeground },
  name: { fontSize: 15, fontWeight: '700', color: colors.foreground },
  sub: { fontSize: 12.5, color: colors.mutedForeground },
  notes: { fontSize: 12, color: colors.foreground },
})
