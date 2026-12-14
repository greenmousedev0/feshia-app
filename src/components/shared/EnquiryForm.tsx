import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { StyleSheet, View } from 'react-native'
import { usePublicCountries } from '@/api/publicApi'
import type { EnquiryContextPrefill } from '@/store/uiStore'
import { FormInput } from '@/components/forms/FormInput'
import { FormSelect } from '@/components/forms/FormSelect'
import { FormSwitch } from '@/components/forms/FormSwitch'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Button } from '@/components/ui/Button'

const enquirySchema = z.object({
  fullName: z.string().min(2, 'Please enter your full name'),
  email: z.string().email('Enter a valid email address'),
  countryCode: z.string().min(2, 'Required'),
  phone: z.string().min(6, 'Enter a valid phone number'),
  destinationCountry: z.string().min(2, 'Select a study destination'),
  universityName: z.string().optional(),
  programmeInterest: z.string().min(2, 'Enter programme or course of interest'),
  studyLevel: z.string().min(2, 'Select intended study level'),
  intake: z.string().optional(),
  message: z.string().min(5, 'Briefly describe how our consultants can help'),
  consentGiven: z.boolean().refine((v) => v === true, {
    message: 'You must consent to FESHIA data processing to submit an enquiry',
  }),
})

export type EnquiryFormValues = z.infer<typeof enquirySchema>

const FALLBACK_COUNTRY_OPTIONS = [
  { label: 'United Kingdom', value: 'United Kingdom' },
  { label: 'United States', value: 'United States' },
  { label: 'Canada', value: 'Canada' },
  { label: 'Germany', value: 'Germany' },
  { label: 'China', value: 'China' },
  { label: 'Russia', value: 'Russia' },
]

const LEVEL_OPTIONS = [
  { label: 'Foundation', value: 'Foundation' },
  { label: 'Undergraduate', value: 'Undergraduate' },
  { label: 'Postgraduate', value: 'Postgraduate' },
  { label: 'PhD / Research', value: 'PhD' },
]

export function EnquiryForm({
  prefill,
  isPending,
  onSubmit,
  onCancel,
}: {
  prefill: EnquiryContextPrefill
  isPending: boolean
  onSubmit: (values: EnquiryFormValues) => void | Promise<void>
  onCancel: () => void
}) {
  const countriesQuery = usePublicCountries()
  const countryOptions = useMemo(() => {
    const apiCountries = countriesQuery.data?.countries ?? []
    const baseList =
      apiCountries.length > 0
        ? apiCountries.map((c) => ({ label: c, value: c }))
        : FALLBACK_COUNTRY_OPTIONS
    const prefillCountry = prefill.destinationCountry?.trim()
    if (
      prefillCountry &&
      !baseList.some((o) => o.value.toLowerCase() === prefillCountry.toLowerCase())
    ) {
      return [{ label: prefillCountry, value: prefillCountry }, ...baseList]
    }
    return baseList
  }, [countriesQuery.data, prefill.destinationCountry])

  const form = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      fullName: '',
      email: '',
      countryCode: '+234',
      phone: '',
      destinationCountry: prefill.destinationCountry || 'United Kingdom',
      universityName: prefill.universityName || '',
      programmeInterest: prefill.programmeInterest || '',
      studyLevel: 'Postgraduate',
      intake: 'September 2027',
      message: '',
      consentGiven: false,
    },
  })

  useEffect(() => {
    form.reset({
      fullName: '',
      email: '',
      countryCode: '+234',
      phone: '',
      destinationCountry: prefill.destinationCountry || 'United Kingdom',
      universityName: prefill.universityName || '',
      programmeInterest: prefill.programmeInterest || '',
      studyLevel: 'Postgraduate',
      intake: 'September 2027',
      message: '',
      consentGiven: false,
    })
  }, [prefill, form])

  return (
    <View style={styles.form}>
      <FormInput
        control={form.control}
        name="fullName"
        label="Full Name"
        required
        placeholder="e.g. Amara Okafor"
        autoComplete="name"
      />
      <FormInput
        control={form.control}
        name="email"
        label="Email Address"
        required
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <View style={styles.row}>
        <View style={styles.codeCol}>
          <FormInput control={form.control} name="countryCode" label="Code" required />
        </View>
        <View style={styles.phoneCol}>
          <FormInput
            control={form.control}
            name="phone"
            label="Phone Number"
            required
            placeholder="803 412 8891"
            keyboardType="phone-pad"
          />
        </View>
      </View>
      <FormSelect
        control={form.control}
        name="destinationCountry"
        label="Destination Country"
        required
        options={countryOptions}
      />
      <FormSelect
        control={form.control}
        name="studyLevel"
        label="Study Level"
        required
        options={LEVEL_OPTIONS}
      />
      <FormInput
        control={form.control}
        name="universityName"
        label="Preferred University"
        hint="Optional if undecided"
        placeholder="e.g. University College London"
      />
      <FormInput
        control={form.control}
        name="programmeInterest"
        label="Programme of Interest"
        required
        placeholder="e.g. MSc Data Science"
      />
      <FormTextArea
        control={form.control}
        name="message"
        label="Message / Questions"
        required
        placeholder="Share your academic background, target intake, or scholarship questions..."
      />
      <FormSwitch
        control={form.control}
        name="consentGiven"
        description="I consent to FESHIA processing my personal information to respond to my study abroad enquiry in accordance with NDPA privacy rules."
      />
      <View style={styles.actions}>
        <Button
          variant="outline"
          onPress={onCancel}
          style={styles.actionBtn}
          accessibilityLabel="Cancel enquiry"
        >
          Cancel
        </Button>
        <Button
          variant="accent"
          loading={isPending}
          onPress={() => form.handleSubmit(onSubmit)()}
          style={styles.actionBtn}
          accessibilityLabel="Submit enquiry"
        >
          Submit Enquiry
        </Button>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  row: { flexDirection: 'row', gap: 10 },
  codeCol: { width: 90 },
  phoneCol: { flex: 1 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  actionBtn: { flex: 1 },
})
