import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { StyleSheet, Text, View } from 'react-native'
import type { RegistrationInvitation } from '@/api/types'
import { FormInput } from '@/components/forms/FormInput'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { colors } from '@/theme/tokens'

const emailSchema = z.object({
  subject: z.string().min(3, 'Email subject is required'),
  body: z.string().min(10, 'Message body is required'),
})

export type LeadEmailValues = z.infer<typeof emailSchema>

export function LeadEmailCard({
  invitation,
  isSending,
  isRegenerating,
  onSendEmail,
  onRegenerate,
}: {
  invitation: RegistrationInvitation | null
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

  return (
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
        <FormInput control={form.control} name="subject" label="Email Subject" required />
        <FormTextArea control={form.control} name="body" label="Message" required />
        <View style={styles.rowBtns}>
          <Button
            size="sm"
            variant="accent"
            style={styles.flexBtn}
            loading={isSending}
            onPress={() => form.handleSubmit(onSendEmail)()}
          >
            Send Email + Invite
          </Button>
          <Button
            size="sm"
            variant="outline"
            style={styles.flexBtn}
            loading={isRegenerating}
            onPress={onRegenerate}
          >
            Regenerate Link
          </Button>
        </View>
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  tokenText: { fontSize: 12, fontWeight: '600', color: colors.accent },
  rowBtns: { flexDirection: 'row', gap: 8 },
  flexBtn: { flex: 1 },
})
