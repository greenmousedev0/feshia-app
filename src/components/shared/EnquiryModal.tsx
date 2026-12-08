import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native'
import { CheckCircle2, Sparkles, X } from 'lucide-react-native'
import { useSubmitEnquiry } from '@/api/publicApi'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input, TextArea } from '@/components/ui/Input'
import { SelectModal } from '@/components/ui/SelectModal'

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

type EnquiryFormValues = z.infer<typeof enquirySchema>

const COUNTRY_OPTIONS = [
  { label: 'United Kingdom', value: 'United Kingdom' },
  { label: 'United States of America', value: 'United States of America' },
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

export function EnquiryModal() {
  const { enquiryModalOpen, enquiryPrefill, closeEnquiryModal } = useUiStore()
  const submitMutation = useSubmitEnquiry()
  const [submittedRef, setSubmittedRef] = useState<string | null>(null)
  const [duplicateNote, setDuplicateNote] = useState(false)

  const form = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      fullName: '',
      email: '',
      countryCode: '+234',
      phone: '',
      destinationCountry: enquiryPrefill.destinationCountry || 'United Kingdom',
      universityName: enquiryPrefill.universityName || '',
      programmeInterest: enquiryPrefill.programmeInterest || '',
      studyLevel: 'Postgraduate',
      intake: 'September 2027',
      message: '',
      consentGiven: false,
    },
  })

  useEffect(() => {
    if (enquiryModalOpen) {
      setSubmittedRef(null)
      setDuplicateNote(false)
      form.reset({
        fullName: '',
        email: '',
        countryCode: '+234',
        phone: '',
        destinationCountry: enquiryPrefill.destinationCountry || 'United Kingdom',
        universityName: enquiryPrefill.universityName || '',
        programmeInterest: enquiryPrefill.programmeInterest || '',
        studyLevel: 'Postgraduate',
        intake: 'September 2027',
        message: '',
        consentGiven: false,
      })
    }
  }, [enquiryModalOpen, enquiryPrefill, form])

  const onSubmit = async (values: EnquiryFormValues) => {
    try {
      const res = await submitMutation.mutateAsync({
        ...values,
        universityId: enquiryPrefill.universityId ?? null,
        universityName: values.universityName || null,
        intake: values.intake || null,
        source: enquiryPrefill.source,
      })
      setSubmittedRef(res.enquiry.referenceNumber)
      setDuplicateNote(res.duplicateDetected)
    } catch (err) {
      Alert.alert('Submission Failed', err instanceof Error ? err.message : 'Please try again')
    }
  }

  return (
    <Modal
      visible={enquiryModalOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={closeEnquiryModal}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Sparkles size={18} color={colors.accent} />
            <Text style={styles.headerTitle} numberOfLines={1}>
              {enquiryPrefill.universityName
                ? `Enquire: ${enquiryPrefill.universityName}`
                : 'Study Abroad Enquiry'}
            </Text>
          </View>
          <Pressable onPress={closeEnquiryModal} hitSlop={8}>
            <X size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Text style={styles.subtitle}>
            No account needed. A Customer Representative will review your request and send a personalized registration link.
          </Text>

          {submittedRef ? (
            <View style={styles.successBox}>
              <CheckCircle2 size={42} color={colors.success} />
              <Text style={styles.successTitle}>Enquiry Received!</Text>
              <Text style={styles.successSub}>Your unique enquiry reference number is:</Text>
              <View style={styles.refBadge}>
                <Text style={styles.refText}>{submittedRef}</Text>
              </View>
              {duplicateNote ? (
                <Text style={styles.dupNote}>
                  We noticed a recent similar enquiry from your email; our advisory team has linked both for faster review.
                </Text>
              ) : null}
              <Text style={styles.successSub}>
                Watch your inbox for an email from our Customer Representative with your single-use FESHIA registration link.
              </Text>
              <Button variant="primary" onPress={closeEnquiryModal} style={styles.doneBtn}>
                Done
              </Button>
            </View>
          ) : (
            <View style={styles.form}>
              <Controller
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormField
                    label="Full Name"
                    required
                    error={form.formState.errors.fullName?.message}
                  >
                    <Input
                      placeholder="e.g. Amara Okafor"
                      value={field.value}
                      onChangeText={field.onChange}
                    />
                  </FormField>
                )}
              />

              <Controller
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormField
                    label="Email Address"
                    required
                    error={form.formState.errors.email?.message}
                  >
                    <Input
                      placeholder="you@example.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      value={field.value}
                      onChangeText={field.onChange}
                    />
                  </FormField>
                )}
              />

              <View style={styles.row}>
                <View style={styles.codeCol}>
                  <Controller
                    control={form.control}
                    name="countryCode"
                    render={({ field }) => (
                      <FormField
                        label="Code"
                        required
                        error={form.formState.errors.countryCode?.message}
                      >
                        <Input value={field.value} onChangeText={field.onChange} />
                      </FormField>
                    )}
                  />
                </View>
                <View style={styles.phoneCol}>
                  <Controller
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormField
                        label="Phone Number"
                        required
                        error={form.formState.errors.phone?.message}
                      >
                        <Input
                          placeholder="803 412 8891"
                          keyboardType="phone-pad"
                          value={field.value}
                          onChangeText={field.onChange}
                        />
                      </FormField>
                    )}
                  />
                </View>
              </View>

              <Controller
                control={form.control}
                name="destinationCountry"
                render={({ field }) => (
                  <FormField
                    label="Destination Country"
                    required
                    error={form.formState.errors.destinationCountry?.message}
                  >
                    <SelectModal
                      title="Destination Country"
                      value={field.value}
                      options={COUNTRY_OPTIONS}
                      onValueChange={field.onChange}
                    />
                  </FormField>
                )}
              />

              <Controller
                control={form.control}
                name="studyLevel"
                render={({ field }) => (
                  <FormField
                    label="Study Level"
                    required
                    error={form.formState.errors.studyLevel?.message}
                  >
                    <SelectModal
                      title="Study Level"
                      value={field.value}
                      options={LEVEL_OPTIONS}
                      onValueChange={field.onChange}
                    />
                  </FormField>
                )}
              />

              <Controller
                control={form.control}
                name="universityName"
                render={({ field }) => (
                  <FormField label="Preferred University" hint="Optional if undecided">
                    <Input
                      placeholder="e.g. University College London"
                      value={field.value ?? ''}
                      onChangeText={field.onChange}
                    />
                  </FormField>
                )}
              />

              <Controller
                control={form.control}
                name="programmeInterest"
                render={({ field }) => (
                  <FormField
                    label="Programme of Interest"
                    required
                    error={form.formState.errors.programmeInterest?.message}
                  >
                    <Input
                      placeholder="e.g. MSc Data Science"
                      value={field.value}
                      onChangeText={field.onChange}
                    />
                  </FormField>
                )}
              />

              <Controller
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormField
                    label="Message / Questions"
                    required
                    error={form.formState.errors.message?.message}
                  >
                    <TextArea
                      placeholder="Share your academic background, target intake, or scholarship questions..."
                      value={field.value}
                      onChangeText={field.onChange}
                    />
                  </FormField>
                )}
              />

              <Controller
                control={form.control}
                name="consentGiven"
                render={({ field }) => (
                  <View style={styles.consentWrap}>
                    <View style={styles.consentRow}>
                      <Switch
                        value={field.value}
                        onValueChange={field.onChange}
                        trackColor={{ false: colors.input, true: colors.accent }}
                        thumbColor="#FFFFFF"
                      />
                      <Text style={styles.consentText}>
                        I consent to FESHIA processing my personal information to respond to my study abroad enquiry in accordance with NDPA privacy rules.
                      </Text>
                    </View>
                    {form.formState.errors.consentGiven ? (
                      <Text style={styles.errorText}>
                        {form.formState.errors.consentGiven.message}
                      </Text>
                    ) : null}
                  </View>
                )}
              />

              <View style={styles.actions}>
                <Button variant="outline" onPress={closeEnquiryModal} style={styles.actionBtn}>
                  Cancel
                </Button>
                <Button
                  variant="accent"
                  loading={submitMutation.isPending}
                  onPress={() => form.handleSubmit(onSubmit)()}
                  style={styles.actionBtn}
                >
                  Submit Enquiry
                </Button>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.foreground,
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 44,
    gap: 16,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedForeground,
  },
  form: {
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  codeCol: {
    width: 90,
  },
  phoneCol: {
    flex: 1,
  },
  consentWrap: {
    gap: 6,
    marginTop: 4,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  consentText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedForeground,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.destructive,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  actionBtn: {
    flex: 1,
  },
  successBox: {
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.xl,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  successTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.foreground,
  },
  successSub: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  refBadge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  refText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  dupNote: {
    fontSize: 12,
    color: colors.warning,
    textAlign: 'center',
  },
  doneBtn: {
    width: '100%',
    marginTop: 6,
  },
})
