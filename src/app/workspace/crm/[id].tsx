import { useLocalSearchParams } from 'expo-router'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useAddLeadActivity,
  useApplicationAdmins,
  useCrmLeadDetail,
  useRegenerateInvitation,
  useSendProspectEmail,
  useTransferLead,
  useUpdateLeadStatus,
} from '@/api/crmApi'
import type { LeadStatus } from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { SelectModal } from '@/components/ui/SelectModal'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'
import { LeadActivityCard } from './_components/LeadActivityCard'
import { LeadEmailCard } from './_components/LeadEmailCard'
import { LeadTransferCard } from './_components/LeadTransferCard'

const LEAD_STATUS_OPTIONS: { label: string; value: LeadStatus }[] = [
  { label: 'New Lead', value: 'New Lead' },
  { label: 'Contact Attempted', value: 'Contact Attempted' },
  { label: 'Contacted', value: 'Contacted' },
  { label: 'Awaiting Response', value: 'Awaiting Response' },
  { label: 'Follow-up Required', value: 'Follow-up Required' },
  { label: 'Interested', value: 'Interested' },
  { label: 'Qualified', value: 'Qualified' },
  { label: 'Not Interested', value: 'Not Interested' },
  { label: 'Closed', value: 'Closed' },
]

export default function CrmLeadDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const { user } = useAuth()
  const detailQuery = useCrmLeadDetail(id)
  const adminsQuery = useApplicationAdmins()
  const updateStatus = useUpdateLeadStatus(id)
  const addActivity = useAddLeadActivity(id)
  const sendEmail = useSendProspectEmail(id)
  const regenInvite = useRegenerateInvitation(id)
  const transferLead = useTransferLead(id)

  if (detailQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading lead record..." />
      </SafeAreaView>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.padded}>
          <ScreenHeader title="Lead Detail" showBack />
          <EmptyState title="Lead Not Found" description="Unable to load this enquiry record." />
        </View>
      </SafeAreaView>
    )
  }

  const { lead, activities, invitation } = detailQuery.data
  const locked = lead.leadStatus === 'Transferred to Application Admin'

  return (
    <RoleGuard allowedRoles={['CUSTOMER_REP', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <ScreenHeader eyebrow={lead.referenceNumber} title={lead.fullName} showBack />

          <Card>
            <CardContent style={styles.summary}>
              <View style={styles.topRow}>
                <StatusBadge status={lead.leadStatus} />
                <StatusBadge status={lead.registrationStatus} />
              </View>
              <Text style={styles.meta}>Email: {lead.email}</Text>
              <Text style={styles.meta}>Phone: {lead.countryCode} {lead.phone}</Text>
              <Text style={styles.meta}>
                Target: {lead.universityName ?? lead.destinationCountry} ({lead.studyLevel})
              </Text>
              <Text style={styles.meta}>Programme: {lead.programmeInterest}</Text>

              {!locked ? (
                <FormField label="Update Lead Status">
                  <SelectModal
                    title="Lead Status"
                    value={lead.leadStatus}
                    options={LEAD_STATUS_OPTIONS}
                    onValueChange={async (val) => {
                      if (!user) return
                      try {
                        await updateStatus.mutateAsync({
                          leadStatus: val as LeadStatus,
                          adminId: user.id,
                          adminName: user.name,
                        })
                      } catch (err) {
                        Alert.alert('Blocked', err instanceof Error ? err.message : 'Update failed')
                      }
                    }}
                  />
                </FormField>
              ) : (
                <Badge variant="info">Transferred — Owned by Application Admin</Badge>
              )}
            </CardContent>
          </Card>

          <LeadEmailCard
            invitation={invitation}
            isSending={sendEmail.isPending}
            isRegenerating={regenInvite.isPending}
            onSendEmail={async (values) => {
              if (!user) return
              const res = await sendEmail.mutateAsync({
                subject: values.subject,
                body: values.body,
                senderId: user.id,
                senderName: user.name,
              })
              Alert.alert('Email Sent', `Invitation token ${res.invitation.token} attached.`)
            }}
            onRegenerate={async () => {
              const inv = await regenInvite.mutateAsync()
              Alert.alert('Regenerated', `New token: ${inv.token}`)
            }}
          />

          {!locked && lead.leadStatus === 'Qualified' ? (
            <LeadTransferCard
              admins={adminsQuery.data ?? []}
              isPending={transferLead.isPending}
              onTransfer={async (values) => {
                if (!user) return
                await transferLead.mutateAsync({
                  toAppAdminId: values.toAppAdminId,
                  handoverNotes: values.handoverNotes.trim(),
                  fromRepId: user.id,
                  fromRepName: user.name,
                })
                Alert.alert('Transferred', 'Prospect handover sent to Application Admin.')
              }}
            />
          ) : null}

          <LeadActivityCard
            activities={activities}
            isPending={addActivity.isPending}
            onAddActivity={async (values) => {
              if (!user) return
              await addActivity.mutateAsync({
                type: values.type,
                notes: values.notes.trim(),
                isInternal: true,
                adminId: user.id,
                adminName: user.name,
              })
            }}
          />
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, padding: 16 },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  summary: { paddingTop: 14, gap: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  meta: { fontSize: 13, color: colors.foreground },
})
