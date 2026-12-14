import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as Linking from 'expo-linking'
import { useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import {
  CheckCircle2,
  CreditCard,
  Download,
  RefreshCw,
  X,
} from 'lucide-react-native'
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { API_BASE_URL, extract_message } from '@/api/client'
import {
  downloadStudentPaymentReceipt,
  isPaymentPaid,
  useInitializeStudentPayment,
  usePaymentConfig,
  useStudentPayments,
  useVerifyStudentPayment,
} from '@/api/studentApi'
import type { StudentPayment } from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

function formatMoney(amount: number, currency = 'NGN'): string {
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${currency} ${amount.toLocaleString()}`
  }
}

function extractPaystackReference(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = Linking.parse(url)
    const refParam = parsed.queryParams?.reference ?? parsed.queryParams?.trxref
    if (typeof refParam === 'string' && refParam.trim().length > 0) {
      return refParam.trim()
    }
    if (Array.isArray(refParam) && typeof refParam[0] === 'string' && refParam[0].trim()) {
      return refParam[0].trim()
    }
  } catch {
    // Fall back to regex parse
  }
  const match = url.match(/[?&](?:reference|trxref)=([^&#]+)/i)
  return match?.[1] ? decodeURIComponent(match[1]).trim() : null
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const base64 = result.includes(',') ? result.split(',')[1] : result
      if (base64) resolve(base64)
      else reject(new Error('Failed to encode receipt data.'))
    }
    reader.onerror = () => reject(new Error('Failed to read receipt data.'))
    reader.readAsDataURL(blob)
  })
}

async function saveOrShareReceiptBlob(
  blob: Blob,
  filename: string,
  paymentId: string,
): Promise<void> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const FileSystem = require('expo-file-system') as {
      cacheDirectory?: string | null
      documentDirectory?: string | null
      EncodingType?: { Base64?: string }
      writeAsStringAsync?: (
        uri: string,
        contents: string,
        options?: { encoding?: string },
      ) => Promise<void>
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sharing = require('expo-sharing') as {
      isAvailableAsync?: () => Promise<boolean>
      shareAsync?: (uri: string, options?: { dialogTitle?: string }) => Promise<void>
    }

    const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory
    if (baseDir && FileSystem.writeAsStringAsync) {
      const targetUri = `${baseDir}${filename}`
      const base64 = await blobToBase64(blob)
      await FileSystem.writeAsStringAsync(targetUri, base64, {
        encoding: FileSystem.EncodingType?.Base64 ?? 'base64',
      })

      if (Sharing?.isAvailableAsync && (await Sharing.isAvailableAsync()) && Sharing.shareAsync) {
        await Sharing.shareAsync(targetUri, {
          dialogTitle: `Share ${filename}`,
        })
        return
      }

      Alert.alert('Receipt Saved', `Saved to ${filename}`)
      return
    }
  } catch {
    // Fall back to Linking below if native file/sharing modules are unavailable
  }

  const fallbackUrl = `${API_BASE_URL.replace(/\/+$/, '')}/student/payments/${encodeURIComponent(paymentId)}/receipt`
  await Linking.openURL(fallbackUrl)
}

export default function StudentPaymentsScreen() {
  const { user } = useAuth()
  const params = useLocalSearchParams<{ reference?: string; trxref?: string }>()
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const handledRefRef = useRef<string | null>(null)

  const configQuery = usePaymentConfig()
  const paymentsQuery = useStudentPayments(user?.id ?? '')
  const initializeMutation = useInitializeStudentPayment(user?.id ?? '')
  const verifyMutation = useVerifyStudentPayment(user?.id ?? '')

  const handleVerifyReference = useCallback(
    async (reference: string, silent = false) => {
      try {
        const verified = await verifyMutation.mutateAsync(reference)
        if (!silent) {
          Alert.alert(
            isPaymentPaid(verified.status) ? 'Payment Verified' : 'Status Updated',
            isPaymentPaid(verified.status)
              ? `Payment ${verified.reference} is confirmed as paid.`
              : `Current status: ${verified.status}`,
          )
        }
      } catch (err) {
        if (!silent) {
          Alert.alert(
            'Verification Failed',
            extract_message(err, 'Unable to verify this payment right now.'),
          )
        }
      }
    },
    [verifyMutation],
  )

  useEffect(() => {
    const paramRef =
      (typeof params.reference === 'string' && params.reference.trim()) ||
      (typeof params.trxref === 'string' && params.trxref.trim()) ||
      null
    if (paramRef && handledRefRef.current !== paramRef) {
      handledRefRef.current = paramRef
      void handleVerifyReference(paramRef)
    }
  }, [params.reference, params.trxref, handleVerifyReference])

  useEffect(() => {
    let active = true
    Linking.getInitialURL()
      .then((initialUrl) => {
        if (!active) return
        const ref = extractPaystackReference(initialUrl)
        if (ref && handledRefRef.current !== ref) {
          handledRefRef.current = ref
          void handleVerifyReference(ref)
        }
      })
      .catch(() => {})

    const sub = Linking.addEventListener('url', (event) => {
      const ref = extractPaystackReference(event.url)
      if (ref && handledRefRef.current !== ref) {
        handledRefRef.current = ref
        void handleVerifyReference(ref)
      }
    })

    return () => {
      active = false
      sub.remove()
    }
  }, [handleVerifyReference])

  const handlePayNow = async (payment: StudentPayment) => {
    try {
      const init = await initializeMutation.mutateAsync(payment.id)
      const checkoutUrl =
        init.authorizationUrl ||
        (init.accessCode ? `https://checkout.paystack.com/${init.accessCode}` : null)

      if (!checkoutUrl) {
        Alert.alert(
          'Checkout Unavailable',
          'Payment checkout URL was not returned. Please try again or contact your advisor.',
        )
        return
      }

      const returnUrl = Linking.createURL('/workspace/student/payments')
      if (Platform.OS === 'web') {
        await Linking.openURL(checkoutUrl)
      } else {
        const result = await WebBrowser.openAuthSessionAsync(
          checkoutUrl,
          returnUrl,
        )
        if (result.type === 'success' && result.url) {
          const callbackRef =
            extractPaystackReference(result.url) ?? init.reference ?? payment.reference
          if (callbackRef) {
            await handleVerifyReference(callbackRef)
            return
          }
        }
        // Also verify if the user closed the browser after paying
        const fallbackRef = init.reference || payment.reference
        if (fallbackRef) {
          await handleVerifyReference(fallbackRef, true)
        }
      }
    } catch (err) {
      Alert.alert(
        'Payment Error',
        extract_message(err, 'Unable to start Paystack checkout.'),
      )
    }
  }

  const handleDownloadReceipt = async (payment: StudentPayment) => {
    setDownloadingId(payment.id)
    try {
      const { blob, filename } = await downloadStudentPaymentReceipt(
        payment.id,
        payment.reference,
      )
      await saveOrShareReceiptBlob(blob, filename, payment.id)
    } catch (err) {
      Alert.alert(
        'Receipt Unavailable',
        extract_message(err, 'Unable to download payment receipt.'),
      )
    } finally {
      setDownloadingId(null)
    }
  }

  const payments = useMemo(() => paymentsQuery.data ?? [], [paymentsQuery.data])
  const selectedPayment = useMemo(
    () => payments.find((p) => p.id === selectedPaymentId) ?? null,
    [payments, selectedPaymentId],
  )

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={
            <RefreshControl
              refreshing={paymentsQuery.isRefetching}
              onRefresh={() => {
                void paymentsQuery.refetch()
                void configQuery.refetch()
              }}
              tintColor={colors.accent}
            />
          }
        >
          <ScreenHeader
            title="Payments"
            description="Review application fees, complete Paystack checkout, and download receipts."
            showBack
          />

          <Card>
            <CardHeader>
              <View style={styles.sectionHeader}>
                <CardTitle>Application Processing Fee</CardTitle>
                <Badge
                  variant={configQuery.data?.enabled === false ? 'warning' : 'info'}
                >
                  {configQuery.data?.enabled === false ? 'Disabled' : 'Paystack'}
                </Badge>
              </View>
            </CardHeader>
            <CardContent style={styles.configBody}>
              {configQuery.isLoading ? (
                <Text maxFontSizeMultiplier={2} style={styles.mutedText}>
                  Loading fee configuration...
                </Text>
              ) : configQuery.isError ? (
                <View style={styles.inlineState}>
                  <Text maxFontSizeMultiplier={2} style={styles.mutedText}>
                    {extract_message(
                      configQuery.error,
                      'Unable to load fee configuration.',
                    )}
                  </Text>
                  <Button
                    size="sm"
                    variant="outline"
                    style={styles.touchBtn}
                    accessibilityLabel="Retry loading payment configuration"
                    onPress={() => configQuery.refetch()}
                  >
                    Retry
                  </Button>
                </View>
              ) : (
                <>
                  <Text maxFontSizeMultiplier={2} style={styles.feeAmount}>
                    {formatMoney(
                      configQuery.data?.amount ?? 0,
                      configQuery.data?.currency ?? 'NGN',
                    )}
                  </Text>
                  <Text maxFontSizeMultiplier={2} style={styles.mutedText}>
                    {configQuery.data?.description ??
                      'FESHIA Application Processing Fee'}
                  </Text>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <View style={styles.sectionHeader}>
                <CardTitle>Payment History</CardTitle>
                <Text maxFontSizeMultiplier={2} style={styles.countText}>
                  {payments.length} total
                </Text>
              </View>
            </CardHeader>
            <CardContent style={styles.list}>
              {paymentsQuery.isLoading ? (
                <LoadingState label="Loading your payments..." />
              ) : paymentsQuery.isError ? (
                <EmptyState
                  title="Unable to Load Payments"
                  description={extract_message(
                    paymentsQuery.error,
                    'Please check your connection and try again.',
                  )}
                  action={
                    <Button
                      size="sm"
                      variant="accent"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading payments"
                      onPress={() => paymentsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : payments.length === 0 ? (
                <View style={styles.inlineState}>
                  <Text maxFontSizeMultiplier={2} style={styles.inlineTitle}>
                    No payment requests yet
                  </Text>
                  <Text maxFontSizeMultiplier={2} style={styles.mutedText}>
                    When an advisor requests an application processing fee for your enquiry, it will appear here.
                  </Text>
                </View>
              ) : (
                payments.map((payment) => {
                  const paid = isPaymentPaid(payment.status)
                  const isInitializingThis =
                    initializeMutation.isPending &&
                    initializeMutation.variables === payment.id
                  const isVerifyingThis =
                    verifyMutation.isPending &&
                    verifyMutation.variables === payment.reference
                  const isDownloadingThis = downloadingId === payment.id
                  const enquiryRef =
                    payment.enquiryReference ??
                    payment.enquiry?.referenceNumber ??
                    null

                  return (
                    <Pressable
                      key={payment.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Open payment details for ${payment.reference || payment.id}, ${formatMoney(payment.amount, payment.currency)}, status ${payment.status}`}
                      style={({ pressed }) => [
                        styles.paymentBox,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setSelectedPaymentId(payment.id)}
                    >
                      <View style={styles.topRow}>
                        <Text maxFontSizeMultiplier={2} style={styles.refText}>
                          {payment.reference || payment.id}
                        </Text>
                        <Badge
                          variant={
                            paid
                              ? 'success'
                              : payment.status.toUpperCase() === 'FAILED'
                                ? 'destructive'
                                : 'warning'
                          }
                        >
                          {payment.status}
                        </Badge>
                      </View>

                      <Text maxFontSizeMultiplier={2} style={styles.rowAmount}>
                        {formatMoney(payment.amount, payment.currency)}
                      </Text>

                      {payment.description ? (
                        <Text maxFontSizeMultiplier={2} style={styles.rowDesc}>
                          {payment.description}
                        </Text>
                      ) : null}

                      {enquiryRef ? (
                        <Text maxFontSizeMultiplier={2} style={styles.mutedText}>
                          Enquiry: {enquiryRef}
                          {payment.enquiry?.programmeInterest
                            ? ` · ${payment.enquiry.programmeInterest}`
                            : ''}
                        </Text>
                      ) : null}

                      <Text maxFontSizeMultiplier={2} style={styles.mutedText}>
                        {paid && payment.paidAt
                          ? `Paid ${formatDateTime(payment.paidAt)}`
                          : payment.createdAt
                            ? `Requested ${formatDateTime(payment.createdAt)}`
                            : ''}
                      </Text>

                      <View style={styles.rowActions}>
                        {paid ? (
                          <Button
                            size="sm"
                            variant="outline"
                            style={[styles.flexBtn, styles.touchBtn]}
                            loading={isDownloadingThis}
                            accessibilityLabel={`Download receipt for ${payment.reference}`}
                            onPress={() => handleDownloadReceipt(payment)}
                          >
                            <Download size={14} color={colors.foreground} />
                            Receipt
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="accent"
                              style={[styles.flexBtn, styles.touchBtn]}
                              loading={isInitializingThis}
                              disabled={isVerifyingThis}
                              accessibilityLabel={`Pay ${formatMoney(payment.amount, payment.currency)} for ${payment.reference}`}
                              onPress={() => handlePayNow(payment)}
                            >
                              <CreditCard size={14} color={colors.accentForeground} />
                              Pay Now
                            </Button>
                            {payment.reference ? (
                              <Button
                                size="sm"
                                variant="outline"
                                style={[styles.flexBtn, styles.touchBtn]}
                                loading={isVerifyingThis}
                                disabled={isInitializingThis}
                                accessibilityLabel={`Verify payment ${payment.reference}`}
                                onPress={() =>
                                  handleVerifyReference(payment.reference)
                                }
                              >
                                <RefreshCw size={14} color={colors.foreground} />
                                Verify
                              </Button>
                            ) : null}
                          </>
                        )}
                      </View>
                    </Pressable>
                  )
                })
              )}
            </CardContent>
          </Card>
        </ScrollView>

        <Modal
          visible={Boolean(selectedPayment)}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedPaymentId(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text maxFontSizeMultiplier={2} style={styles.modalTitle}>
                  Payment Details
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close payment details"
                  style={({ pressed }) => [
                    styles.closeBtn,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setSelectedPaymentId(null)}
                >
                  <X size={18} color={colors.foreground} />
                </Pressable>
              </View>

              {selectedPayment ? (
                <View style={styles.modalBody}>
                  <View style={styles.topRow}>
                    <Text maxFontSizeMultiplier={2} style={styles.feeAmount}>
                      {formatMoney(
                        selectedPayment.amount,
                        selectedPayment.currency,
                      )}
                    </Text>
                    <Badge
                      variant={
                        isPaymentPaid(selectedPayment.status)
                          ? 'success'
                          : selectedPayment.status.toUpperCase() === 'FAILED'
                            ? 'destructive'
                            : 'warning'
                      }
                    >
                      {selectedPayment.status}
                    </Badge>
                  </View>

                  <DetailLine
                    label="Reference"
                    value={selectedPayment.reference || selectedPayment.id}
                  />
                  {selectedPayment.description ? (
                    <DetailLine
                      label="Description"
                      value={selectedPayment.description}
                    />
                  ) : null}
                  {selectedPayment.customMessage ? (
                    <DetailLine
                      label="Advisor Note"
                      value={selectedPayment.customMessage}
                    />
                  ) : null}
                  {selectedPayment.enquiryReference ??
                  selectedPayment.enquiry?.referenceNumber ? (
                    <DetailLine
                      label="Enquiry"
                      value={
                        selectedPayment.enquiryReference ??
                        selectedPayment.enquiry?.referenceNumber ??
                        ''
                      }
                    />
                  ) : null}
                  {selectedPayment.channel ? (
                    <DetailLine label="Channel" value={selectedPayment.channel} />
                  ) : null}
                  {selectedPayment.gatewayResponse ? (
                    <DetailLine
                      label="Gateway"
                      value={selectedPayment.gatewayResponse}
                    />
                  ) : null}
                  {selectedPayment.paidAt ? (
                    <DetailLine
                      label="Paid At"
                      value={formatDateTime(selectedPayment.paidAt)}
                    />
                  ) : null}
                  {selectedPayment.createdAt ? (
                    <DetailLine
                      label="Created"
                      value={formatDateTime(selectedPayment.createdAt)}
                    />
                  ) : null}

                  <View style={styles.modalActions}>
                    {isPaymentPaid(selectedPayment.status) ? (
                      <Button
                        variant="accent"
                        fullWidth
                        style={styles.touchBtn}
                        loading={downloadingId === selectedPayment.id}
                        accessibilityLabel={`Download receipt for ${selectedPayment.reference}`}
                        onPress={() => handleDownloadReceipt(selectedPayment)}
                      >
                        <Download size={15} color={colors.accentForeground} />
                        Download Receipt
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="accent"
                          style={[styles.flexBtn, styles.touchBtn]}
                          loading={
                            initializeMutation.isPending &&
                            initializeMutation.variables === selectedPayment.id
                          }
                          disabled={verifyMutation.isPending}
                          accessibilityLabel={`Pay now for ${selectedPayment.reference}`}
                          onPress={() => handlePayNow(selectedPayment)}
                        >
                          <CreditCard size={15} color={colors.accentForeground} />
                          Pay Now
                        </Button>
                        {selectedPayment.reference ? (
                          <Button
                            variant="outline"
                            style={[styles.flexBtn, styles.touchBtn]}
                            loading={
                              verifyMutation.isPending &&
                              verifyMutation.variables ===
                                selectedPayment.reference
                            }
                            disabled={initializeMutation.isPending}
                            accessibilityLabel={`Verify payment ${selectedPayment.reference}`}
                            onPress={() =>
                              handleVerifyReference(selectedPayment.reference)
                            }
                          >
                            <CheckCircle2 size={15} color={colors.foreground} />
                            Verify Status
                          </Button>
                        ) : null}
                      </>
                    )}
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </RoleGuard>
  )
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text maxFontSizeMultiplier={2} style={styles.detailLabel}>
        {label}
      </Text>
      <Text maxFontSizeMultiplier={2} style={styles.detailValue}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingBottom: 36, gap: 16 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  countText: { fontSize: 12.5, fontWeight: '600', color: colors.mutedForeground },
  configBody: { gap: 6 },
  feeAmount: { fontSize: 22, fontWeight: '800', color: colors.foreground },
  mutedText: { fontSize: 13, color: colors.mutedForeground, lineHeight: 18.5 },
  list: { gap: 10 },
  touchBtn: { minHeight: MIN_TAP },
  flexBtn: { flex: 1, minWidth: 120 },
  inlineState: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 8,
  },
  inlineTitle: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  paymentBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  refText: { fontSize: 12.5, fontWeight: '700', color: colors.mutedForeground },
  rowAmount: { fontSize: 18, fontWeight: '800', color: colors.foreground },
  rowDesc: { fontSize: 13.5, fontWeight: '600', color: colors.foreground },
  rowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  pressed: { opacity: 0.85 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 20, 25, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.foreground },
  closeBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  modalBody: { gap: 10 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  modalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
})
