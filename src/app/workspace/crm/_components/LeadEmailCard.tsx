import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { KeyRound, Mail, RefreshCw, Send } from 'lucide-react-native'
import { Platform, StyleSheet, Text, View } from 'react-native'
import type { EmailRecord, RegistrationInvitation } from '@/api/types'
import { FormInput } from '@/components/forms/FormInput'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { formatDate, formatDateTime } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const emailSchema = z.object({
  subject: z.string().trim().min(3, 'Email subject is required'),
  body: z.string().trim().min(10, 'Message body is required'),
})

export type LeadEmailValues = z.infer<typeof emailSchema>

export function LeadEmailCard({
  invitation,
  emails = [],
  isSending,
  isRegenerating,
  onSendEmail,
  onRegenerate,
}: {
  invitation: RegistrationInvitation | null
  emails?: EmailRecord[]
  isSending: boolean
  isRegenerating: boolean
  onSendEmail: (values: LeadEmailValues) => Promise<void>
  onRegenerate: () => Promise<void>
}) {
  const form = useForm<LeadEmailValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      subject: 'Your FESHIA Study Abroad Consultation & Portal Link',
      body: 'Thank you for reaching out to FESHIA. Use your personalized registration link below to track your enquiry.',
    },
  })

  const inviteBadgeVariant =
    invitation?.status === 'USED'
      ? 'success'
      : invitation?.status === 'EXPIRED'
        ? 'warning'
        : 'secondary'

  const inviteBoxStyle =
    invitation?.status === 'USED'
      ? styles.tokenBoxSuccess
      : invitation?.status === 'EXPIRED'
        ? styles.tokenBoxWarning
        : styles.tokenBoxActive

  const busy = isSending || isRegenerating

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registration Invitation & Email</CardTitle>
        <CardDescription>
          Send a consultation update and attach a personalized portal invite token.
        </CardDescription>
      </CardHeader>
      <CardContent style={styles.form}>
        {invitation ? (
          <View style={[styles.tokenBox, inviteBoxStyle]}>
            <View style={styles.tokenHeader}>
              <View style={styles.tokenTitleRow}>
                <KeyRound size={14} color={colors.foreground} />
                <Text maxFontSizeMultiplier={2} style={styles.tokenLabel}>
                  Invite Token
                </Text>
              </View>
              <Badge variant={inviteBadgeVariant}>{invitation.status}</Badge>
            </View>
            <Text maxFontSizeMultiplier={2} selectable style={styles.tokenValue}>
              {invitation.token}
            </Text>
            <Text maxFontSizeMultiplier={2} style={styles.tokenExpiry}>
              {invitation.usedAt
                ? `Activated ${formatDate(invitation.usedAt)}`
                : `Expires ${formatDate(invitation.expiresAt)}`}
            </Text>
          </View>
        ) : (
          <View style={styles.noTokenBox}>
            <Text maxFontSizeMultiplier={2} style={styles.noTokenText}>
              No registration token generated yet. Sending an email creates and attaches an active invite link automatically.
            </Text>
          </View>
        )}

        <FormInput control={form.control} name="subject" label="Email Subject" required />
        <FormTextArea control={form.control} name="body" label="Message" required />

        <View style={styles.rowBtns}>
          <Button
            size="sm"
            variant="accent"
            fullWidth
            style={styles.touchBtn}
            icon={<Send size={15} color={colors.accentForeground} />}
            loading={isSending}
            disabled={busy}
            accessibilityLabel="Send Email and Registration Link"
            onPress={() => form.handleSubmit(onSendEmail)()}
          >
            Send Email & Registration Link
          </Button>
          <Button
            size="sm"
            variant="outline"
            fullWidth
            style={styles.touchBtn}
            icon={<RefreshCw size={15} color={colors.foreground} />}
            loading={isRegenerating}
            disabled={busy}
            accessibilityLabel="Regenerate Invite Link"
            onPress={onRegenerate}
          >
            Regenerate Invite Link
          </Button>
        </View>

        {emails.length > 0 ? (
          <View style={styles.historySection}>
            <Text maxFontSizeMultiplier={2} style={styles.historyTitle}>
              Sent Emails ({emails.length})
            </Text>
            {emails.map((email) => (
              <View key={email.id} style={styles.emailRow}>
                <View style={styles.emailTop}>
                  <View style={styles.emailTitleRow}>
                    <Mail size={13} color={colors.mutedForeground} />
                    <Text
                      maxFontSizeMultiplier={2}
                      numberOfLines={1}
                      style={styles.emailSubject}
                    >
                      {email.subject}
                    </Text>
                  </View>
                  <Badge
                    variant={
                      email.deliveryStatus === 'FAILED'
                        ? 'destructive'
                        : email.deliveryStatus === 'QUEUED'
                          ? 'warning'
                          : 'success'
                    }
                  >
                    {email.deliveryStatus}
                  </Badge>
                </View>
                <Text maxFontSizeMultiplier={2} style={styles.emailMeta}>
                  By {email.senderName} · {formatDateTime(email.sentAt)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  tokenBox: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: 12,
    gap: 6,
  },
  tokenBoxActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.border,
  },
  tokenBoxSuccess: {
    backgroundColor: colors.successBg,
    borderColor: colors.successBorder,
  },
  tokenBoxWarning: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
  },
  tokenHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  tokenTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tokenLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  tokenValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  tokenExpiry: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  noTokenBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.muted,
    padding: 12,
  },
  noTokenText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  rowBtns: {
    gap: 10,
    marginTop: 4,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  historySection: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  historyTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.mutedForeground,
  },
  emailRow: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.background,
    padding: 10,
    gap: 4,
  },
  emailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  emailTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emailSubject: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  emailMeta: {
    fontSize: 11.5,
    color: colors.mutedForeground,
  },
})
