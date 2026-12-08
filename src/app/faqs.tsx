import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react-native'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicFaqs } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function FaqsScreen() {
  const faqsQuery = usePublicFaqs()
  const [openId, setOpenId] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string>('All')

  const faqs = useMemo(() => faqsQuery.data ?? [], [faqsQuery.data])

  const categories = useMemo(() => {
    const unique = Array.from(new Set(faqs.map((f) => f.category)))
    return ['All', ...unique]
  }, [faqs])

  const visibleFaqs = useMemo(() => {
    if (selectedCategory === 'All') return faqs
    return faqs.filter((f) => f.category === selectedCategory)
  }, [faqs, selectedCategory])

  if (faqsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <LoadingState label="Loading FAQs..." />
      </SafeAreaView>
    )
  }

  if (faqsQuery.isError) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.padded}>
          <ScreenHeader title="Frequently Asked Questions" showBack />
          <View style={styles.stateWrap}>
            <EmptyState
              title="Unable to load FAQs"
              description="We could not reach the help center right now. Check your connection and try again."
              action={
                <Button
                  variant="accent"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading FAQs"
                  onPress={() => faqsQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          </View>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.contentColumn}>
          <ScreenHeader
            title="Frequently Asked Questions"
            description="Answers on admissions, visas, scholarships, and FESHIA workflows."
            showBack
          />

          {faqs.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {categories.map((cat) => {
                const active = selectedCategory === cat
                return (
                  <Pressable
                    key={cat}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter FAQs by ${cat}`}
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.chip,
                      active && styles.chipActive,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      setSelectedCategory(cat)
                      setOpenId(null)
                    }}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                      maxFontSizeMultiplier={2}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>
          ) : null}

          {visibleFaqs.length === 0 ? (
            <EmptyState
              title={faqs.length === 0 ? 'No FAQs published yet' : `No FAQs in ${selectedCategory}`}
              description={
                faqs.length === 0
                  ? 'Admissions and visa guidance questions will appear here.'
                  : 'Try another category or reset to view all questions.'
              }
              action={
                faqs.length === 0 ? (
                  <Button
                    variant="outline"
                    size="sm"
                    style={styles.touchBtn}
                    accessibilityLabel="Refresh FAQs"
                    onPress={() => faqsQuery.refetch()}
                  >
                    Refresh
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    style={styles.touchBtn}
                    accessibilityLabel="Show all FAQ categories"
                    onPress={() => setSelectedCategory('All')}
                  >
                    Show All FAQs
                  </Button>
                )
              }
            />
          ) : (
            <View style={styles.list}>
              {visibleFaqs.map((faq) => {
                const isOpen = openId === faq.id
                return (
                  <Pressable
                    key={faq.id}
                    accessibilityRole="button"
                    accessibilityLabel={faq.question}
                    accessibilityHint={isOpen ? 'Collapse answer' : 'Expand answer'}
                    accessibilityState={{ expanded: isOpen }}
                    style={({ pressed }) => [styles.faqPressable, pressed && styles.pressed]}
                    onPress={() => setOpenId(isOpen ? null : faq.id)}
                  >
                    <Card>
                      <CardContent style={styles.body}>
                        <View style={styles.topRow}>
                          <Badge variant="outline">{faq.category}</Badge>
                          {isOpen ? (
                            <ChevronUp size={18} color={colors.mutedForeground} />
                          ) : (
                            <ChevronDown size={18} color={colors.mutedForeground} />
                          )}
                        </View>
                        <Text style={styles.question} maxFontSizeMultiplier={2}>
                          {faq.question}
                        </Text>
                        {isOpen ? (
                          <View style={styles.answerWrap}>
                            <Text style={styles.answer} maxFontSizeMultiplier={2}>
                              {faq.answer}
                            </Text>
                          </View>
                        ) : null}
                      </CardContent>
                    </Card>
                  </Pressable>
                )
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  stateWrap: { flex: 1, justifyContent: 'center' },
  container: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  contentColumn: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 14 },
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  chipTextActive: {
    color: colors.primaryForeground,
  },
  list: { gap: 12 },
  faqPressable: { minHeight: MIN_TAP },
  body: { paddingTop: 16, gap: 10 },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  question: {
    fontSize: 15.5,
    fontWeight: '700',
    lineHeight: 22,
    color: colors.foreground,
  },
  answerWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  answer: {
    fontSize: 14.5,
    lineHeight: 23,
    color: colors.foreground,
  },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})

