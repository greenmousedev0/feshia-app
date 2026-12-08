import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicFaqs } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { colors } from '@/theme/tokens'

export default function FaqsScreen() {
  const faqsQuery = usePublicFaqs()
  const [openId, setOpenId] = useState<string | null>(null)

  if (faqsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading FAQs..." />
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          eyebrow="Help Center"
          title="Frequently Asked Questions"
          description="Answers on admissions, visas, scholarships, and FESHIA workflows."
          showBack
        />

        {(faqsQuery.data ?? []).map((faq) => {
          const isOpen = openId === faq.id
          return (
            <Pressable
              key={faq.id}
              onPress={() => setOpenId(isOpen ? null : faq.id)}
            >
              <Card>
                <CardContent style={styles.body}>
                  <View style={styles.topRow}>
                    <Badge variant="outline">{faq.category}</Badge>
                    {isOpen ? (
                      <ChevronUp size={16} color={colors.mutedForeground} />
                    ) : (
                      <ChevronDown size={16} color={colors.mutedForeground} />
                    )}
                  </View>
                  <Text style={styles.question}>{faq.question}</Text>
                  {isOpen ? <Text style={styles.answer}>{faq.answer}</Text> : null}
                </CardContent>
              </Card>
            </Pressable>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 32, gap: 10 },
  body: { paddingTop: 14, gap: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  question: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  answer: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
})
