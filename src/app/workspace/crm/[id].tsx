import { useState } from 'react'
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
import type { ActivityType, LeadStatus } from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input, TextArea } from '@/components/ui/Input'
import { SelectModal } from '@/components/ui/SelectModal'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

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

const ACTIVITY_TYPES: { label: string; value: ActivityType }[] = [
  { label: 'Call', value: 'CALL' },
  { label: 'Note', value: 'NOTE' },
  { label: 'Meeting', value: 'MEETING' },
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

  const [activityType, setActivityType] = useState<ActivityType>('CALL')
  const [activityNotes, setActivityNotes] = useState('')
  const [emailSubject, setEmailSubject] = useState('Your FESHIA Study Abroad Consultation & Portal Link')
  const [emailBody, setEmailBody] = useState(
    'Thank you for reaching out to FESHIA. Use your personalized registration link below to track your enquiry.',
  )
  const [targetAdminId, setTargetAdminId] = useState('usr-app-1')
  const [handoverNotes, setHandoverNotes] = useState('')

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
        <ScrollView contentContainerStyle={styles.container}>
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

          <Card>
            <CardHeader>
              <CardTitle>Registration Invitation & Email</CardTitle>
            </CardHeader>
            <CardContent style={styles.form}>
              {invitation ? (
                <Text style={styles.tokenText}>
                  Token: {invitation.token} ({invitation.status})
                </Text>
              ) : null}
              <FormField label="Email Subject">
                <Input value={emailSubject} onChangeText={setEmailSubject} />
              </FormField>
              <FormField label="Message">
                <TextArea value={emailBody} onChangeText={setEmailBody} />
              </FormField>
              <View style={styles.rowBtns}>
                <Button
                  size="sm"
                  variant="accent"
                  style={styles.flexBtn}
                  loading={sendEmail.isPending}
                  onPress={async () => {
                    if (!user) return
                    const res = await sendEmail.mutateAsync({
                      subject: emailSubject,
                      body: emailBody,
                      senderId: user.id,
                      senderName: user.name,
                    })
                    Alert.alert('Email Sent', `Invitation token ${res.invitation.token} attached.`)
                  }}
                >
                  Send Email + Invite
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  style={styles.flexBtn}
                  loading={regenInvite.isPending}
                  onPress={async () => {
                    const inv = await regenInvite.mutateAsync()
                    Alert.alert('Regenerated', `New token: ${inv.token}`)
                  }}
                >
                  Regenerate Link
                </Button>
              </View>
            </CardContent>
          </Card>

          {!locked && lead.leadStatus === 'Qualified' ? (
            <Card>
              <CardHeader>
                <CardTitle>Transfer to Application Admin</CardTitle>
              </CardHeader>
              <CardContent style={styles.form}>
                <FormField label="Application Admin">
                  <SelectModal
                    title="Select Application Admin"
                    value={targetAdminId}
                    options={(adminsQuery.data ?? []).map((a) => ({
                      label: a.name,
                      value: a.id,
                    }))}
                    onValueChange={setTargetAdminId}
                  />
                </FormField>
                <FormField label="Mandatory Handover Notes" required>
                  <TextArea
                    placeholder="Summarize qualification checks and documents discussed..."
                    value={handoverNotes}
                    onChangeText={setHandoverNotes}
                  />
                </FormField>
                <Button
                  variant="primary"
                  loading={transferLead.isPending}
                  onPress={async () => {
                    if (!user || !handoverNotes.trim()) {
                      Alert.alert('Notes Required', 'Please enter handover notes before transferring.')
                      return
                    }
                    await transferLead.mutateAsync({
                      toAppAdminId: targetAdminId,
                      handoverNotes: handoverNotes.trim(),
                      fromRepId: user.id,
                      fromRepName: user.name,
                    })
                    Alert.alert('Transferred', 'Prospect handover sent to Application Admin.')
                  }}
                >
                  Transfer Qualified Prospect
                </Button>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Log Activity & Timeline ({activities.length})</CardTitle>
            </CardHeader>
            <CardContent style={styles.form}>
              <SelectModal
                title="Activity Type"
                value={activityType}
                options={ACTIVITY_TYPES}
                onValueChange={(v) => setActivityType(v as ActivityType)}
              />
              <TextArea
                placeholder="Log call outcome, meeting note, or follow-up..."
                value={activityNotes}
                onChangeText={setActivityNotes}
              />
              <Button
                variant="outline"
                loading={addActivity.isPending}
                onPress={async () => {
                  if (!user || !activityNotes.trim()) return
                  await addActivity.mutateAsync({
                    type: activityType,
                    notes: activityNotes.trim(),
                    isInternal: true,
                    adminId: user.id,
                    adminName: user.name,
                  })
                  setActivityNotes('')
                }}
              >
                Add Internal Activity
              </Button>

              {activities.map((a) => (
                <View key={a.id} style={styles.actBox}>
                  <View style={styles.topRow}>
                    <Badge variant="secondary">{a.type}</Badge>
                    <Text style={styles.date}>{formatDateTime(a.createdAt)}</Text>
                  </View>
                  <Text style={styles.actNote}>{a.notes}</Text>
                </View>
              ))}
            </CardContent>
          </Card>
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
  form: { gap: 10 },
  tokenText: { fontSize: 12, fontWeight: '600', color: colors.accent },
  rowBtns: { flexDirection: 'row', gap: 8 },
  flexBtn: { flex: 1 },
  actBox: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, gap: 4 },
  date: { fontSize: 11, color: colors.mutedForeground },
  actNote: { fontSize: 12.5, color: colors.foreground },
})
