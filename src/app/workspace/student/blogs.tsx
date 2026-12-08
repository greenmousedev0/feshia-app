import { AlertCircle } from 'lucide-react-native'
import { Alert, Platform, StyleSheet, Text, View } from 'react-native'
import { useCreateStudentBlog, useStudentBlogs } from '@/api/studentApi'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'
import { StudentBlogForm, type StudentBlogFormValues } from './_components/StudentBlogForm'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function StudentBlogsScreen() {
  const { user } = useAuth()
  const blogsQuery = useStudentBlogs(user?.id ?? '')
  const createMutation = useCreateStudentBlog(user?.id ?? '', user?.name ?? 'Student')

  const handleSubmit = async (values: StudentBlogFormValues, submitForReview: boolean) => {
    try {
      await createMutation.mutateAsync({
        title: values.title.trim(),
        category: values.category.trim(),
        excerpt: values.excerpt?.trim() || values.content.slice(0, 120),
        content: values.content.trim(),
        submitForReview,
      })
      Alert.alert(
        submitForReview ? 'Submitted for Moderation' : 'Draft Saved',
        submitForReview
          ? 'An Article Admin will review your story before publication.'
          : 'Your draft has been saved.',
      )
    } catch (err) {
      Alert.alert(
        'Submission Failed',
        err instanceof Error ? err.message : 'Unable to save your blog post',
      )
      throw err
    }
  }

  const blogs = blogsQuery.data ?? []

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <KeyboardAwareScreen>
        <ScreenHeader
          title="My Blogs"
          description="Draft articles or submit study abroad stories for editorial review."
          showBack
        />

        <StudentBlogForm isPending={createMutation.isPending} onSubmit={handleSubmit} />

        <Card>
          <CardHeader>
            <View style={styles.headerRow}>
              <CardTitle>Your Submissions</CardTitle>
              <Text maxFontSizeMultiplier={2} style={styles.countText}>
                {blogs.length} total
              </Text>
            </View>
          </CardHeader>
          <CardContent style={styles.list}>
            {blogsQuery.isLoading ? (
              <LoadingState label="Loading your blogs..." />
            ) : blogsQuery.isError ? (
              <View style={styles.inlineState}>
                <Text maxFontSizeMultiplier={2} style={styles.inlineTitle}>
                  Unable to load your submissions
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.inlineSub}>
                  Please check your connection and try again.
                </Text>
                <Button
                  size="sm"
                  variant="accent"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading your blog submissions"
                  onPress={() => blogsQuery.refetch()}
                >
                  Retry
                </Button>
              </View>
            ) : blogs.length === 0 ? (
              <View style={styles.inlineState}>
                <Text maxFontSizeMultiplier={2} style={styles.inlineTitle}>
                  No stories submitted yet
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.inlineSub}>
                  Write a draft or submit your first study abroad story using the editor above.
                </Text>
              </View>
            ) : (
              blogs.map((b) => (
                <View key={b.id} style={styles.blogBox}>
                  <View style={styles.topRow}>
                    <Badge variant="outline">{b.category}</Badge>
                    <StatusBadge status={b.status} />
                  </View>
                  <Text maxFontSizeMultiplier={2} style={styles.blogTitle}>
                    {b.title}
                  </Text>
                  {b.excerpt ? (
                    <Text maxFontSizeMultiplier={2} style={styles.excerpt} numberOfLines={2}>
                      {b.excerpt}
                    </Text>
                  ) : null}
                  {b.publishedAt ? (
                    <Text maxFontSizeMultiplier={2} style={styles.metaText}>
                      Published {formatDate(b.publishedAt)}
                    </Text>
                  ) : null}
                  {b.rejectionReason ? (
                    <View style={styles.feedbackBox}>
                      <AlertCircle size={15} color={colors.destructive} />
                      <Text maxFontSizeMultiplier={2} style={styles.reject}>
                        Feedback: {b.rejectionReason}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </CardContent>
        </Card>
      </KeyboardAwareScreen>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  countText: { fontSize: 12.5, fontWeight: '600', color: colors.mutedForeground },
  list: { gap: 10 },
  touchBtn: { minHeight: MIN_TAP },
  inlineState: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 8,
  },
  inlineTitle: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  inlineSub: { fontSize: 13, lineHeight: 18.5, color: colors.mutedForeground },
  blogBox: {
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
  blogTitle: { fontSize: 15, fontWeight: '700', color: colors.foreground, lineHeight: 21 },
  excerpt: { fontSize: 13, lineHeight: 18.5, color: colors.mutedForeground },
  metaText: { fontSize: 12, fontWeight: '600', color: colors.mutedForeground },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 4,
    padding: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.destructive,
    backgroundColor: colors.card,
  },
  reject: { flex: 1, fontSize: 12.5, lineHeight: 18, color: colors.destructive },
})

