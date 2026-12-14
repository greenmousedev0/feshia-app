import { useState } from 'react'
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CheckCircle2, Sparkles, X } from 'lucide-react-native'
import { extract_message } from '@/api/client'
import { useSubmitEnquiry } from '@/api/publicApi'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'
import { Button } from '@/components/ui/Button'
import { EnquiryForm, type EnquiryFormValues } from './EnquiryForm'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export function EnquiryModal() {
  const { enquiryModalOpen, enquiryPrefill, closeEnquiryModal } = useUiStore()
  const submitMutation = useSubmitEnquiry()
  const insets = useSafeAreaInsets()
  const [submittedRef, setSubmittedRef] = useState<string | null>(null)
  const [duplicateNote, setDuplicateNote] = useState(false)

  const handleClose = () => {
    setSubmittedRef(null)
    setDuplicateNote(false)
    closeEnquiryModal()
  }

  const handleSubmit = async (values: EnquiryFormValues) => {
    try {
      const res = await submitMutation.mutateAsync({
        ...values,
        universityId: enquiryPrefill.universityId ?? null,
        universityName: values.universityName || null,
        intake: values.intake || null,
        source: enquiryPrefill.source,
      })
      setSubmittedRef(res.referenceNumber)
      setDuplicateNote(Boolean(res.duplicateDetected))
    } catch (err) {
      Alert.alert('Submission Failed', extract_message(err, 'Please try again'))
    }
  }

  return (
    <Modal
      visible={enquiryModalOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={[styles.root, { paddingTop: Math.max(insets.top, 0) }]}>
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Sparkles size={18} color={colors.accent} />
            <Text style={styles.headerTitle} numberOfLines={1}>
              {enquiryPrefill.universityName
                ? `Enquire: ${enquiryPrefill.universityName}`
                : 'Study Abroad Enquiry'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close enquiry modal"
            onPress={handleClose}
            style={{ minWidth: MIN_TAP, minHeight: MIN_TAP, alignItems: 'center', justifyContent: 'center' }}
            hitSlop={4}
          >
            <X size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <KeyboardAwareScrollView
          bottomOffset={24}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 20 },
          ]}
        >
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
              <Button variant="primary" onPress={handleClose} style={styles.doneBtn}>
                Done
              </Button>
            </View>
          ) : (
            <EnquiryForm
              prefill={enquiryPrefill}
              isPending={submitMutation.isPending}
              onSubmit={handleSubmit}
              onCancel={handleClose}
            />
          )}
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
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
  headerTitleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: 12 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: colors.foreground, flex: 1 },
  scrollContent: { padding: 20, gap: 16 },
  subtitle: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
  successBox: {
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.xl,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  successTitle: { fontSize: 19, fontWeight: '800', color: colors.foreground },
  successSub: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground, textAlign: 'center' },
  refBadge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  refText: { fontSize: 18, fontWeight: '800', color: colors.primary },
  dupNote: { fontSize: 12, color: colors.warning, textAlign: 'center' },
  doneBtn: { width: '100%', marginTop: 6 },
})
