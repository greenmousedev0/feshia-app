import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Sparkles } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAiDeepSearch, type AiDeepSearchResult } from '@/api/publicApi'
import { FormSelect } from '@/components/forms/FormSelect'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors } from '@/theme/tokens'
import { AiSearchResults } from './_components/AiSearchResults'

const searchSchema = z.object({
  query: z.string().min(3, 'Enter a study abroad question'),
  country: z.string(),
})

type SearchValues = z.infer<typeof searchSchema>

const COUNTRY_FILTER_OPTIONS = [
  { label: 'All Countries', value: 'ALL' },
  { label: 'United Kingdom', value: 'United Kingdom' },
  { label: 'United States', value: 'United States' },
  { label: 'Canada', value: 'Canada' },
  { label: 'Germany', value: 'Germany' },
  { label: 'China', value: 'China' },
  { label: 'Russia', value: 'Russia' },
]

export default function AiSearchScreen() {
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const [result, setResult] = useState<AiDeepSearchResult | null>(null)
  const searchMutation = useAiDeepSearch()

  const form = useForm<SearchValues>({
    resolver: zodResolver(searchSchema),
    defaultValues: {
      query: 'MSc Data Science universities in UK or Canada with WAEC/IELTS info',
      country: 'ALL',
    },
  })

  const onSearch = async (values: SearchValues) => {
    const res = await searchMutation.mutateAsync(values)
    setResult(res)
  }

  const activeCountry = form.watch('country')

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          eyebrow="AI Research Assistant"
          title="AI Deep Search"
          description="Ask natural-language questions about universities, programmes, tuition, and visa pathways."
        />

        <Card>
          <CardContent style={styles.formCard}>
            <FormTextArea
              control={form.control}
              name="query"
              label="Your Study Abroad Question"
              placeholder="e.g. Tuition-free Master's in Informatics in Germany..."
            />
            <FormSelect
              control={form.control}
              name="country"
              label="Filter by Destination"
              options={COUNTRY_FILTER_OPTIONS}
            />
            <Button
              variant="accent"
              loading={searchMutation.isPending}
              onPress={() => form.handleSubmit(onSearch)()}
            >
              <Sparkles size={16} color="#FFFFFF" />
              <Text style={styles.btnText}>Run Deep Search</Text>
            </Button>
          </CardContent>
        </Card>

        {result ? (
          <AiSearchResults
            result={result}
            onTalkToConsultant={() =>
              openEnquiryModal({
                source: 'AI_SEARCH',
                destinationCountry: activeCountry === 'ALL' ? '' : activeCountry,
              })
            }
            onKnowMore={(u) =>
              openEnquiryModal({
                source: 'AI_SEARCH',
                universityId: u.id,
                universityName: u.name,
                destinationCountry: u.country,
              })
            }
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  formCard: { paddingTop: 14, gap: 14 },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
})
