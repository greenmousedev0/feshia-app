import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, CheckCircle2 } from 'lucide-react-native'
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
  submitError,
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
  submitError?: string | null
  onSubmit: (values: RegisterValues) => void | Promise<void>
}) {
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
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
          <Text style={styles.verifiedTitle} maxFontSizeMultiplier={2}>
            Verified Enquiry Linked
          </Text>
        </View>
        <View style={styles.verifiedMeta}>
          <Badge variant="outline">{enquiry.referenceNumber}</Badge>
          <Text style={styles.verifiedSub} maxFontSizeMultiplier={2}>
            {enquiry.universityName ?? enquiry.destinationCountry}
          </Text>
        </View>
      </View>

      <FormInput
        control={form.control}
        name="fullName"
        label="Full Name"
        required
        autoComplete="name"
        returnKeyType="next"
      />
      <FormInput
        control={form.control}
        name="email"
        label="Email Address"
        required
        editable={false}
        hint="Locked to your invited enquiry email."
        style={styles.readOnlyInput}
      />
      <FormInput
        control={form.control}
        name="phone"
        label="Phone Number"
        required
        placeholder="+233 244 551 902"
        keyboardType="phone-pad"
        autoComplete="tel"
        returnKeyType="next"
      />
      <FormInput
        control={form.control}
        name="password"
        label="Create Password"
        required
        placeholder="Minimum 6 characters"
        secureTextEntry
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={() => form.handleSubmit(onSubmit)()}
      />

      {submitError ? (
        <View style={styles.errorBanner} accessibilityLiveRegion="polite">
          <AlertCircle size={16} color={colors.destructive} />
          <Text style={styles.errorBannerText} maxFontSizeMultiplier={2}>
            {submitError}
          </Text>
        </View>
      ) : null}

      <Button
        variant="accent"
        fullWidth
        loading={isPending}
        accessibilityLabel="Create student account and link enquiry"
        onPress={() => form.handleSubmit(onSubmit)()}
      >
        Create Account & Link Enquiry
      </Button>
    </View>
  )
}

const styles = StyleSheet.create({
  form: {
    gap: 14,
  },
  verifiedBox: {
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.lg,
    padding: 12,
    gap: 8,
  },
  verifiedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  verifiedTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.success,
    flexShrink: 1,
  },
  verifiedMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  verifiedSub: {
    fontSize: 13,
    lineHeight: 18.5,
    color: colors.foreground,
    flexShrink: 1,
  },
  readOnlyInput: {
    backgroundColor: colors.muted,
    color: colors.mutedForeground,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(220, 38, 38, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.28)',
    borderRadius: radii.md,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18.5,
    fontWeight: '600',
    color: colors.destructive,
  },
})
