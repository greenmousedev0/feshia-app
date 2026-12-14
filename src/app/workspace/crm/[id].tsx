import { useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import {
  CreditCard,
  Hand,
  Lock,
  Mail,
  MapPin,
  Phone,
  UserCheck,
} from 'lucide-react-native'
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { extract_message } from '@/api/client'
import {
  DEFAULT_PAYMENT_REQUEST_MESSAGE,
  isLeadQualified,
  isLeadTransferred,
  toLeadStatusCode,
  useAddLeadActivity,
  useApplicationAdmins,
  useClaimLead,
  useCrmLeadDetail,
  useRegenerateInvitation,
  useRequestLeadPayment,
  useSendProspectEmail,
  useTransferLead,
  useUpdateLeadStatus,
} from '@/api/crmApi'
import type { LeadStatus } from '@/api/types'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { SelectModal } from '@/components/ui/SelectModal'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'
import { LeadActivityCard } from './_components/LeadActivityCard'
import { LeadEmailCard } from './_components/LeadEmailCard'
import { LeadTransferCard } from './_components/LeadTransferCard'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const LEAD_STATUS_OPTIONS: { label: string; value: string }[] = [
  { label: 'New Lead', value: 'NEW' },
  { label: 'Contacted', value: 'CONTACTED' },
  { label: 'Follow-up Required', value: 'FOLLOW_UP' },
  { label: 'Qualified', value: 'QUALIFIED' },
  { label: 'Not Interested', value: 'UNQUALIFIED' },
  { label: 'Closed', value: 'CLOSED' },
]

const QUICK_STATUS_ACTIONS: { label: string; value: string }[] = [
  { label: 'Contacted', value: 'CONTACTED' },
  { label: 'Follow-up', value: 'FOLLOW_UP' },
  { label: 'Qualified', value: 'QUALIFIED' },
]

export default function CrmLeadDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const { user } = useAuth()
  const [paymentMessage, setPaymentMessage] = useState(
    DEFAULT_PAYMENT_REQUEST_MESSAGE,
  )

  const detailQuery = useCrmLeadDetail(id)
  const adminsQuery = useApplicationAdmins()
  const claimLead = useClaimLead(id)
  const updateStatus = useUpdateLeadStatus(id)
  const addActivity = useAddLeadActivity(id)
  const sendEmail = useSendProspectEmail(id)
  const regenInvite = useRegenerateInvitation(id)
  const requestPayment = useRequestLeadPayment(id)
  const transferLead = useTransferLead(id)

  if (detailQuery.isLoading) {
    return (
      <RoleGuard allowedRoles={['CUSTOMER_REP', 'SUPER_ADMIN']}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <LoadingState label="Loading lead record..." />
        </SafeAreaView>
      </RoleGuard>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <RoleGuard allowedRoles={['CUSTOMER_REP', 'SUPER_ADMIN']}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.padded}>
            <ScreenHeader title="Lead Detail" showBack />
            <EmptyState
              title="Lead Not Found"
              description={extract_message(
                detailQuery.error,
                'Unable to load this enquiry record. Check the reference or try again.',
              )}
              action={
                <Button
                  size="sm"
                  variant="outline"
                  fullWidth
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading lead detail"
                  onPress={() => detailQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          </View>
        </SafeAreaView>
      </RoleGuard>
    )
  }

  const { lead, activities, emails, invitation, transfer } = detailQuery.data
  const locked = isLeadTransferred(lead.leadStatus)
  const currentStatusCode = toLeadStatusCode(lead.leadStatus)
  const isUnclaimed = !lead.isClaimed && !lead.assignedRepId

  const handleClaim = async () => {
    try {
      await claimLead.mutateAsync(
        user ? { id: user.id, name: user.name } : undefined,
      )
      Alert.alert('Lead Claimed', 'You are now the assigned advisor for this lead.')
    } catch (err) {
      Alert.alert(
        'Claim Failed',
        extract_message(err, 'Unable to claim lead ownership.'),
      )
    }
  }

  const handleStatusChange = async (nextStatusCode: string) => {
    if (nextStatusCode === currentStatusCode) return
    try {
      await updateStatus.mutateAsync({
        leadStatus: nextStatusCode as LeadStatus,
        adminId: user?.id,
        adminName: user?.name,
      })
    } catch (err) {
      Alert.alert('Update Failed', extract_message(err, 'Status update failed.'))
    }
  }

  const handleRequestPayment = async () => {
    try {
      await requestPayment.mutateAsync(paymentMessage)
      Alert.alert(
        'Payment Requested',
        'A processing fee invoice has been issued to the student.',
      )
    } catch (err) {
      Alert.alert(
        'Payment Request Failed',
        extract_message(err, 'Unable to issue payment request.'),
      )
    }
  }

  return (
    <RoleGuard allowedRoles={['CUSTOMER_REP', 'SUPER_ADMIN']}>
      <KeyboardAwareScreen>
        <ScreenHeader
          title={lead.fullName}
          description={`${lead.referenceNumber} · Created ${formatDateTime(lead.createdAt)}`}
          showBack
        />

        <Card>
          <CardHeader>
            <CardTitle>Prospect Overview</CardTitle>
          </CardHeader>
          <CardContent style={styles.summary}>
            <View style={styles.topRow}>
              <Badge variant="outline">{lead.referenceNumber}</Badge>
              <StatusBadge status={lead.leadStatus} />
              <StatusBadge status={lead.registrationStatus} />
            </View>

            <View style={styles.infoList}>
              <View style={styles.infoRow}>
                <Mail size={15} color={colors.mutedForeground} />
                <Text maxFontSizeMultiplier={2} selectable style={styles.infoText}>
                  {lead.email}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Phone size={15} color={colors.mutedForeground} />
                <Text maxFontSizeMultiplier={2} selectable style={styles.infoText}>
                  {lead.countryCode} {lead.phone}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <MapPin size={15} color={colors.mutedForeground} />
                <Text maxFontSizeMultiplier={2} style={styles.infoText}>
                  {lead.universityName ?? lead.destinationCountry} ·{' '}
                  {lead.programmeInterest} ({lead.studyLevel}
                  {lead.intake ? `, ${lead.intake}` : ''})
                </Text>
              </View>
              <View style={styles.infoRow}>
                <UserCheck size={15} color={colors.mutedForeground} />
                <Text maxFontSizeMultiplier={2} style={styles.infoText}>
                  Assigned Rep: {lead.assignedRepName ?? 'Unassigned'}
                </Text>
              </View>
            </View>

            {isUnclaimed && !locked ? (
              <Button
                size="sm"
                variant="accent"
                fullWidth
                style={styles.touchBtn}
                icon={<Hand size={15} color={colors.accentForeground} />}
                loading={claimLead.isPending}
                accessibilityLabel="Claim lead ownership"
                onPress={handleClaim}
              >
                Claim Lead Ownership
              </Button>
            ) : null}

            {lead.message ? (
              <View style={styles.messageBox}>
                <Text maxFontSizeMultiplier={2} style={styles.messageLabel}>
                  Student Enquiry Note
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.messageText}>
                  {lead.message}
                </Text>
              </View>
            ) : null}

            {!locked ? (
              <View style={styles.statusSection}>
                <Text maxFontSizeMultiplier={2} style={styles.quickLabel}>
                  Quick Status Step
                </Text>
                <View style={styles.quickRow}>
                  {QUICK_STATUS_ACTIONS.map((opt) => {
                    const active = currentStatusCode === opt.value
                    return (
                      <Pressable
                        key={opt.value}
                        accessibilityRole="button"
                        accessibilityLabel={`Set lead status to ${opt.label}`}
                        accessibilityState={{
                          selected: active,
                          disabled: updateStatus.isPending,
                        }}
                        disabled={updateStatus.isPending}
                        onPress={() => handleStatusChange(opt.value)}
                        style={({ pressed }) => [
                          styles.statusChip,
                          active && styles.statusChipActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text
                          maxFontSizeMultiplier={2}
                          style={[
                            styles.statusChipText,
                            active && styles.statusChipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>

                <FormField label="All Lead Statuses">
                  <SelectModal
                    title="Lead Status"
                    value={currentStatusCode}
                    options={LEAD_STATUS_OPTIONS}
                    onValueChange={handleStatusChange}
                  />
                </FormField>
              </View>
            ) : (
              <View style={styles.lockedBanner}>
                <Lock size={16} color={colors.info} />
                <View style={styles.lockedBody}>
                  <Text maxFontSizeMultiplier={2} style={styles.lockedTitle}>
                    Transferred — Owned by Application Admin
                  </Text>
                  {transfer ? (
                    <Text maxFontSizeMultiplier={2} style={styles.lockedSub}>
                      Assigned to {transfer.toAppAdminName} ({transfer.status})
                      {transfer.handoverNotes
                        ? ` · ${transfer.handoverNotes}`
                        : ''}
                    </Text>
                  ) : null}
                </View>
              </View>
            )}
          </CardContent>
        </Card>

        {!locked ? (
          <Card>
            <CardHeader>
              <View style={styles.paymentHeader}>
                <CardTitle>Application Fee Payment</CardTitle>
                {lead.payment?.status ? (
                  <StatusBadge status={lead.payment.status} />
                ) : null}
              </View>
              <CardDescription>
                Issue or update the student’s processing fee invoice before handover.
              </CardDescription>
            </CardHeader>
            <CardContent style={styles.paymentBody}>
              {lead.payment ? (
                <Text maxFontSizeMultiplier={2} style={styles.paymentMeta}>
                  {lead.payment.reference ? `Ref: ${lead.payment.reference} · ` : ''}
                  {lead.payment.currency ?? 'NGN'}{' '}
                  {lead.payment.amount?.toLocaleString() ?? 'Configured fee'}
                </Text>
              ) : null}
              <FormField label="Custom Message to Student">
                <TextInput
                  value={paymentMessage}
                  onChangeText={setPaymentMessage}
                  multiline
                  numberOfLines={3}
                  placeholder={DEFAULT_PAYMENT_REQUEST_MESSAGE}
                  placeholderTextColor={colors.mutedForeground}
                  accessibilityLabel="Payment request message to student"
                  maxFontSizeMultiplier={2}
                  style={styles.paymentInput}
                />
              </FormField>
              <Button
                size="sm"
                variant="outline"
                fullWidth
                style={styles.touchBtn}
                icon={<CreditCard size={15} color={colors.foreground} />}
                loading={requestPayment.isPending}
                accessibilityLabel="Request payment from student"
                onPress={handleRequestPayment}
              >
                Request Payment
              </Button>
            </CardContent>
          </Card>
        ) : null}

        <LeadEmailCard
          invitation={invitation}
          emails={emails}
          isSending={sendEmail.isPending}
          isRegenerating={regenInvite.isPending}
          onSendEmail={async (values) => {
            try {
              const res = await sendEmail.mutateAsync({
                subject: values.subject,
                body: values.body,
                senderId: user?.id,
                senderName: user?.name,
              })
              Alert.alert(
                'Email Sent',
                res.invitation?.token
                  ? `Invitation token ${res.invitation.token} attached.`
                  : 'Branded email with registration link sent.',
              )
            } catch (err) {
              Alert.alert(
                'Send Failed',
                extract_message(err, 'Unable to send email.'),
              )
            }
          }}
          onRegenerate={async () => {
            try {
              const inv = await regenInvite.mutateAsync()
              Alert.alert('Regenerated', `New token: ${inv.token}`)
            } catch (err) {
              Alert.alert(
                'Error',
                extract_message(err, 'Unable to regenerate link.'),
              )
            }
          }}
        />

        {!locked && isLeadQualified(currentStatusCode) ? (
          <LeadTransferCard
            admins={adminsQuery.data ?? []}
            isPending={transferLead.isPending}
            onTransfer={async (values) => {
              try {
                await transferLead.mutateAsync({
                  toAppAdminId: values.toAppAdminId,
                  handoverNotes: values.handoverNotes.trim(),
                  fromRepId: user?.id,
                  fromRepName: user?.name,
                })
                Alert.alert(
                  'Transferred',
                  'Prospect handover sent to Application Admin.',
                )
              } catch (err) {
                Alert.alert(
                  'Transfer Failed',
                  extract_message(err, 'Unable to transfer lead.'),
                )
              }
            }}
          />
        ) : null}

        <LeadActivityCard
          activities={activities}
          studentName={lead.fullName}
          locked={locked}
          isPending={addActivity.isPending}
          onAddActivity={async (values) => {
            try {
              await addActivity.mutateAsync({
                type: values.type,
                notes: values.notes.trim(),
                isInternal: values.isInternal,
                attachments: values.attachments,
                adminId: user?.id,
                adminName: user?.name,
              })
            } catch (err) {
              Alert.alert(
                'Error',
                extract_message(err, 'Unable to log activity.'),
              )
            }
          }}
        />
      </KeyboardAwareScreen>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, padding: 20 },
  summary: { gap: 12 },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  infoList: {
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.foreground,
  },
  messageBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    padding: 12,
    gap: 4,
  },
  messageLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mutedForeground,
  },
  messageText: {
    fontSize: 13.5,
    lineHeight: 19.5,
    color: colors.foreground,
  },
  statusSection: {
    gap: 10,
    paddingTop: 4,
  },
  quickLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.foreground,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusChip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusChipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  statusChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  statusChipTextActive: {
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  lockedBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    backgroundColor: colors.infoBg,
  },
  lockedBody: {
    flex: 1,
    gap: 2,
  },
  lockedTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.info,
  },
  lockedSub: {
    fontSize: 12.5,
    color: colors.foreground,
  },
  paymentHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  paymentBody: {
    gap: 10,
  },
  paymentMeta: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  paymentInput: {
    minHeight: 76,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.lg,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.foreground,
    textAlignVertical: 'top',
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  pressed: {
    opacity: 0.85,
  },
})
