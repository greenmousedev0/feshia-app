import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Platform, StyleSheet, View } from 'react-native'
import { FormInput } from '@/components/forms/FormInput'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const blogSchema = z.object({
  title: z.string().min(4, 'Article title is required'),
  category: z.string().min(2, 'Category is required'),
  excerpt: z.string().optional(),
  content: z.string().min(20, 'Write at least 20 characters for your story'),
})

export type StudentBlogFormValues = z.infer<typeof blogSchema>

export function StudentBlogForm({
  isPending,
  onSubmit,
}: {
  isPending: boolean
  onSubmit: (values: StudentBlogFormValues, submitForReview: boolean) => Promise<void>
}) {
  const [activeMode, setActiveMode] = useState<'draft' | 'review' | null>(null)

  const form = useForm<StudentBlogFormValues>({
    resolver: zodResolver(blogSchema),
    defaultValues: {
      title: '',
      category: 'Student Life',
      excerpt: '',
      content: '',
    },
  })

  const handleAction = (submitForReview: boolean) =>
    form.handleSubmit(async (values) => {
      setActiveMode(submitForReview ? 'review' : 'draft')
      try {
        await onSubmit(values, submitForReview)
        form.reset({ title: '', category: 'Student Life', excerpt: '', content: '' })
      } finally {
        setActiveMode(null)
      }
    })()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Write a Study Abroad Story</CardTitle>
      </CardHeader>
      <CardContent style={styles.form}>
        <FormInput
          control={form.control}
          name="title"
          label="Article Title"
          required
          placeholder="e.g. Preparing My UK CAS & Visa Interview"
        />
        <FormInput control={form.control} name="category" label="Category" required />
        <FormInput
          control={form.control}
          name="excerpt"
          label="Short Excerpt"
          placeholder="One-sentence summary..."
        />
        <FormTextArea
          control={form.control}
          name="content"
          label="Story Content"
          required
          placeholder="Share your experience..."
        />
        <View style={styles.actions}>
          <Button
            variant="outline"
            style={[styles.flexBtn, styles.touchBtn]}
            loading={isPending && activeMode === 'draft'}
            disabled={isPending}
            accessibilityLabel="Save story as draft"
            onPress={() => handleAction(false)}
          >
            Save Draft
          </Button>
          <Button
            variant="accent"
            style={[styles.flexBtn, styles.touchBtn]}
            loading={isPending && activeMode === 'review'}
            disabled={isPending}
            accessibilityLabel="Submit story for editorial review"
            onPress={() => handleAction(true)}
          >
            Submit Review
          </Button>
        </View>
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  flexBtn: { flex: 1, minWidth: 130 },
  touchBtn: { minHeight: MIN_TAP },
})

