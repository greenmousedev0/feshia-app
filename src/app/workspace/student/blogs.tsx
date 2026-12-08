import { useState } from 'react'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useCreateStudentBlog, useStudentBlogs } from '@/api/studentApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input, TextArea } from '@/components/ui/Input'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'

export default function StudentBlogsScreen() {
  const { user } = useAuth()
  const blogsQuery = useStudentBlogs(user?.id ?? '')
  const createMutation = useCreateStudentBlog(user?.id ?? '', user?.name ?? 'Student')

  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Student Life')
  const [excerpt, setExcerpt] = useState('')
  const [content, setContent] = useState('')

  const submitBlog = async (submitForReview: boolean) => {
    if (!title.trim() || !content.trim()) {
      Alert.alert('Missing Fields', 'Please provide a title and article body.')
      return
    }
    await createMutation.mutateAsync({
      title: title.trim(),
      category: category.trim() || 'Student Life',
      excerpt: excerpt.trim() || content.slice(0, 120),
      content: content.trim(),
      submitForReview,
    })
    setTitle('')
    setExcerpt('')
    setContent('')
    Alert.alert(
      submitForReview ? 'Submitted for Moderation' : 'Draft Saved',
      submitForReview
        ? 'An Article Admin will review your story before publication.'
        : 'Your draft has been saved.',
    )
  }

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader eyebrow="Student Stories" title="My Blogs" showBack />

          <Card>
            <CardHeader>
              <CardTitle>Write a Study Abroad Story</CardTitle>
            </CardHeader>
            <CardContent style={styles.form}>
              <FormField label="Article Title" required>
                <Input placeholder="e.g. Preparing My UK CAS & Visa Interview" value={title} onChangeText={setTitle} />
              </FormField>
              <FormField label="Category">
                <Input value={category} onChangeText={setCategory} />
              </FormField>
              <FormField label="Short Excerpt">
                <Input placeholder="One-sentence summary..." value={excerpt} onChangeText={setExcerpt} />
              </FormField>
              <FormField label="Story Content" required>
                <TextArea placeholder="Share your experience..." value={content} onChangeText={setContent} />
              </FormField>
              <View style={styles.actions}>
                <Button
                  variant="outline"
                  style={styles.flexBtn}
                  loading={createMutation.isPending}
                  onPress={() => submitBlog(false)}
                >
                  Save Draft
                </Button>
                <Button
                  variant="accent"
                  style={styles.flexBtn}
                  loading={createMutation.isPending}
                  onPress={() => submitBlog(true)}
                >
                  Submit Review
                </Button>
              </View>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Your Submissions</CardTitle>
            </CardHeader>
            <CardContent style={styles.list}>
              {blogsQuery.isLoading ? (
                <LoadingState label="Loading your blogs..." />
              ) : (
                (blogsQuery.data ?? []).map((b) => (
                  <View key={b.id} style={styles.blogBox}>
                    <View style={styles.topRow}>
                      <Badge variant="outline">{b.category}</Badge>
                      <StatusBadge status={b.status} />
                    </View>
                    <Text style={styles.blogTitle}>{b.title}</Text>
                    {b.rejectionReason ? (
                      <Text style={styles.reject}>Feedback: {b.rejectionReason}</Text>
                    ) : null}
                  </View>
                ))
              )}
            </CardContent>
          </Card>
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  form: { gap: 12 },
  actions: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
  list: { gap: 10 },
  blogBox: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  blogTitle: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  reject: { fontSize: 12, color: colors.destructive },
})
