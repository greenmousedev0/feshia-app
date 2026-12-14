import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRightLeft, Info } from 'lucide-react-native'
import { Platform, StyleSheet, Text, View } from 'react-native'
import type { User } from '@/api/types'
import { FormSelect } from '@/components/forms/FormSelect'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const transferSchema = z.object({
  toAppAdminId: z.string().min(1, 'Select an Application Admin'),
  handoverNotes: z.string().trim().min(10, 'Enter mandatory handover notes (min 10 characters)'),
})

export type LeadTransferValues = z.infer<typeof transferSchema>

export function LeadTransferCard({
  admins,
  isPending,
  onTransfer,
}: {
  admins: User[]
  isPending: boolean
  onTransfer: (values: LeadTransferValues) => Promise<void>
}) {
  const form = useForm<LeadTransferValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      toAppAdminId: admins[0]?.id ?? '',
      handoverNotes: '',
    },
  })

  const selectedAdminId = form.watch('toAppAdminId')

  useEffect(() => {
    if (!selectedAdminId && admins.length > 0 && admins[0]?.id) {
      form.setValue('toAppAdminId', admins[0].id, { shouldValidate: true })
    }
  }, [admins, selectedAdminId, form])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Transfer to Application Admin</CardTitle>
        <CardDescription>
          Hand over this qualified prospect for 13-stage admissions processing.
        </CardDescription>
      </CardHeader>
      <CardContent style={styles.form}>
        <View style={styles.noticeBox}>
          <Info size={15} color={colors.info} />
          <Text maxFontSizeMultiplier={2} style={styles.noticeText}>
            Transferring sends an ownership request to the selected Application Admin. Ownership moves once accepted.
          </Text>
        </View>

        {admins.length === 0 ? (
          <View style={styles.emptyAdmins}>
            <Text maxFontSizeMultiplier={2} style={styles.emptyAdminsText}>
              No active Application Admins available right now. Try refreshing before transferring.
            </Text>
          </View>
        ) : (
          <FormSelect
            control={form.control}
            name="toAppAdminId"
            label="Application Admin"
            required
            options={admins.map((a) => ({ label: a.name, value: a.id }))}
          />
        )}

        <FormTextArea
          control={form.control}
          name="handoverNotes"
          label="Mandatory Handover Notes"
          required
          placeholder="Summarize qualification checks and documents discussed..."
        />

        <Button
          size="sm"
          variant="primary"
          fullWidth
          style={styles.touchBtn}
          icon={<ArrowRightLeft size={15} color={colors.primaryForeground} />}
          loading={isPending}
          disabled={admins.length === 0 || isPending}
          accessibilityLabel="Transfer Qualified Prospect"
          onPress={() => form.handleSubmit(onTransfer)()}
        >
          Transfer Qualified Prospect
        </Button>
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    backgroundColor: colors.infoBg,
  },
  noticeText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.info,
  },
  emptyAdmins: {
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.warningBg,
  },
  emptyAdminsText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.warning,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
})
