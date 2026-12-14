import { useEffect, useMemo, useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, AlertTriangle, Sparkles } from 'lucide-react-native'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { extract_message } from '@/api/client'
import {
  DEFAULT_AI_DISCLAIMER,
  useAiDeepSearch,
  usePublicCountries,
  type AiDeepSearchResult,
} from '@/api/publicApi'
import { FormSelect } from '@/components/forms/FormSelect'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'
import { AiSearchResults } from './_components/AiSearchResults'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const searchSchema = z.object({
  query: z.string().min(3, 'Enter a study abroad question'),
  country: z.string(),
})

type SearchValues = z.infer<typeof searchSchema>

const STARTER_PROMPTS: { label: string; query: string; country: string }[] = [
  {
    label: 'UK / Canada Data Science',
    query: 'MSc Data Science universities in UK or Canada with WAEC/IELTS info',
    country: 'ALL',
  },
  {
    label: 'Germany tuition-free Master’s',
    query: 'Tuition-free Master’s in Informatics in Germany with blocked account timeline',
    country: 'Germany',
  },
  {
    label: 'China / Russia English MBBS',
    query: 'English-taught MBBS programmes and scholarship options in China or Russia',
    country: 'ALL',
  },
  {
    label: 'USA STEM OPT research',
    query: 'US universities with Computer Science Master’s and STEM OPT eligibility',
    country: 'United States',
  },
]

export default function AiSearchScreen() {
  const params = useLocalSearchParams<{ q?: string; country?: string }>()
  const openEnquiryModal = useUiStore((s) => s.openEnquiryModal)
  const [result, setResult] = useState<AiDeepSearchResult | null>(null)
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const [searchError, setSearchError] = useState<string | null>(null)
  const searchMutation = useAiDeepSearch()
  const countriesQuery = usePublicCountries()

  const countryFilterOptions = useMemo(() => {
    const list = countriesQuery.data?.countries ?? []
    return [
      { label: 'All Countries', value: 'ALL' },
      ...list.map((c) => ({ label: c, value: c })),
    ]
  }, [countriesQuery.data])

  const initialQuery = typeof params.q === 'string' ? params.q : ''
  const initialCountry = typeof params.country === 'string' && params.country ? params.country : 'ALL'

  const form = useForm<SearchValues>({
    resolver: zodResolver(searchSchema),
    defaultValues: {
      query: initialQuery,
      country: initialCountry,
    },
  })

  useEffect(() => {
    if (typeof params.q === 'string' && params.q.trim()) {
      form.setValue('query', params.q.trim(), { shouldValidate: true })
    }
    if (typeof params.country === 'string' && params.country.trim()) {
      form.setValue('country', params.country.trim(), { shouldValidate: true })
    }
  }, [params.q, params.country, form])

  const onSearch = async (values: SearchValues) => {
    setSearchError(null)
    try {
      const res = await searchMutation.mutateAsync({
        query: values.query.trim(),
        country: values.country,
        sessionId,
      })
      if (res.sessionId) {
        setSessionId(res.sessionId)
      }
      setResult(res)
    } catch (err) {
      setSearchError(
        extract_message(
          err,
          'Unable to complete AI Deep Search right now. Please try again.',
        ),
      )
    }
  }

  const activeQuery = form.watch('query')
  const activeCountry = form.watch('country')

  return (
    <KeyboardAwareScreen edges={['top']} contentStyle={styles.screenContent}>
      <ScreenHeader
        title="AI Deep Search"
        description="Ask natural-language questions about universities, programmes, tuition, and visa pathways."
      />

      <Card>
        <CardContent style={styles.formCard}>
          <View style={styles.starterSection}>
            <Text style={styles.starterLabel}>Starter prompts</Text>
            <View style={styles.starterGrid}>
              {STARTER_PROMPTS.map((preset) => {
                const selected =
                  activeQuery.trim() === preset.query && activeCountry === preset.country
                return (
                  <Pressable
                    key={preset.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Use starter prompt: ${preset.label}`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      form.setValue('query', preset.query, { shouldValidate: true })
                      form.setValue('country', preset.country, { shouldValidate: true })
                      setSearchError(null)
                    }}
                    style={({ pressed }) => [
                      styles.starterChip,
                      selected && styles.starterChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.starterChipText,
                        selected && styles.starterChipTextActive,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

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
            options={countryFilterOptions}
          />
          <Button
            variant="accent"
            fullWidth
            icon={<Sparkles size={16} color={colors.accentForeground} />}
            loading={searchMutation.isPending}
            accessibilityLabel="Run AI Deep Search"
            onPress={() => form.handleSubmit(onSearch)()}
          >
            Run Deep Search
          </Button>
        </CardContent>
      </Card>

      {searchError ? (
        <View style={styles.errorBox} accessibilityRole="alert">
          <AlertCircle size={18} color={colors.destructive} />
          <View style={styles.errorBody}>
            <Text style={styles.errorTitle}>Search could not complete</Text>
            <Text style={styles.errorText}>{searchError}</Text>
            <Button
              variant="outline"
              size="sm"
              style={styles.touchBtn}
              accessibilityLabel="Retry AI Deep Search"
              onPress={() => form.handleSubmit(onSearch)()}
            >
              Try Again
            </Button>
          </View>
        </View>
      ) : null}

      {!result ? (
        <View style={styles.disclaimer}>
          <AlertTriangle size={16} color={colors.warning} />
          <Text style={styles.disclaimerText}>{DEFAULT_AI_DISCLAIMER}</Text>
        </View>
      ) : null}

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
    </KeyboardAwareScreen>
  )
}

const styles = StyleSheet.create({
  screenContent: { paddingTop: 12, paddingBottom: 32, gap: 16 },
  formCard: { paddingTop: 18, gap: 16 },
  starterSection: { gap: 8 },
  starterLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.foreground,
  },
  starterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  starterChip: {
    minHeight: MIN_TAP,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  starterChipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  starterChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  starterChipTextActive: {
    color: colors.secondaryForeground,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.destructive,
    borderRadius: radii.lg,
    padding: 14,
  },
  errorBody: { flex: 1, gap: 6 },
  errorTitle: { fontSize: 14, fontWeight: '700', color: colors.destructive },
  errorText: { fontSize: 13, lineHeight: 19, color: colors.foreground },
  disclaimer: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radii.lg,
    padding: 14,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    color: colors.warning,
  },
  touchBtn: { minHeight: MIN_TAP, alignSelf: 'flex-start', marginTop: 4 },
  pressed: { opacity: 0.85 },
})

