import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2 } from 'lucide-react-native'
import { StyleSheet, Text, View } from 'react-native'
import { FormInput } from '@/components/forms/FormInput'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { colors, radii } from '@/theme/tokens'

const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(6, 'Phone number is required'),
  password: z.string().min(6, 'Minimum 6 characters'),
})

export type RegisterValues = z.infer<typeof registerSchema>

export function RegisterInvitedForm({
  enquiry,
  isPending,
  onSubmit,
}: {
  enquiry: {
    referenceNumber: string
    fullName: string
    email: string
    universityName: string | null
    destinationCountry: string
  }
  isPending: boolean
  onSubmit: (values: RegisterValues) => void | Promise<void>
}) {
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: enquiry.fullName,
      email: enquiry.email,
      phone: '',
      password: '',
    },
  })

  useEffect(() => {
    form.reset({
      fullName: enquiry.fullName,
      email: enquiry.email,
      phone: '',
      password: '',
    })
  }, [enquiry, form])

  return (
    <View style={styles.form}>
      <View style={styles.verifiedBox}>
        <View style={styles.verifiedTop}>
          <CheckCircle2 size={16} color={colors.success} />
          <Text style={styles.verifiedTitle}>Verified Enquiry Linked</Text>
        </View>
        <View style={styles.verifiedMeta}>
          <Badge variant="outline">{enquiry.referenceNumber}</Badge>
          <Text style={styles.verifiedSub}>
            {enquiry.universityName ?? enquiry.destinationCountry}
          </Text>
        </View>
      </View>

      <FormInput control={form.control} name="fullName" label="Full Name" required />
      <FormInput
        control={form.control}
        name="email"
        label="Email Address"
        required
        editable={false}
        style={styles.readOnlyInput}
      />
      <FormInput
        control={form.control}
        name="phone"
        label="Phone Number"
        required
        placeholder="+233 244 551 902"
        keyboardType="phone-pad"
      />
      <FormInput
        control={form.control}
        name="password"
        label="Create Password"
        required
        placeholder="Minimum 6 characters"
        secureTextEntry
      />
      <Button
        variant="accent"
        loading={isPending}
        onPress={() => form.handleSubmit(onSubmit)()}
      >
        Create Account & Link Enquiry
      </Button>
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  verifiedBox: {
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.lg,
    padding: 12,
    gap: 6,
  },
  verifiedTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  verifiedTitle: { fontSize: 13, fontWeight: '700', color: colors.success },
  verifiedMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  verifiedSub: { fontSize: 12.5, color: colors.foreground },
  readOnlyInput: { backgroundColor: colors.secondary },
})
