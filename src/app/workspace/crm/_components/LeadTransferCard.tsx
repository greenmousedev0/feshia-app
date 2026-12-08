import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { StyleSheet } from 'react-native'
import type { User } from '@/api/types'
import { FormSelect } from '@/components/forms/FormSelect'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

const transferSchema = z.object({
  toAppAdminId: z.string().min(1, 'Select an Application Admin'),
  handoverNotes: z.string().min(10, 'Enter mandatory handover notes (min 10 characters)'),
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
      toAppAdminId: admins[0]?.id ?? 'usr-app-1',
      handoverNotes: '',
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Transfer to Application Admin</CardTitle>
      </CardHeader>
      <CardContent style={styles.form}>
        <FormSelect
          control={form.control}
          name="toAppAdminId"
          label="Application Admin"
          required
          options={admins.map((a) => ({ label: a.name, value: a.id }))}
        />
        <FormTextArea
          control={form.control}
          name="handoverNotes"
          label="Mandatory Handover Notes"
          required
          placeholder="Summarize qualification checks and documents discussed..."
        />
        <Button
          variant="primary"
          loading={isPending}
          onPress={() => form.handleSubmit(onTransfer)()}
        >
          Transfer Qualified Prospect
        </Button>
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 10 },
})
