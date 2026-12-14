import { useState } from 'react'
import { Image } from 'expo-image'
import { AlertCircle, Pencil } from 'lucide-react-native'
import { Alert, Platform, StyleSheet, Text, View } from 'react-native'
import { extract_message } from '@/api/client'
import {
  useCreateStudentBlog,
  useStudentBlogs,
  useUpdateStudentBlog,
} from '@/api/studentApi'
import type { BlogPost } from '@/api/types'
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
import {
  StudentBlogForm,
  type StudentBlogFormValues,
} from './_components/StudentBlogForm'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function StudentBlogsScreen() {
  const { user } = useAuth()
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null)
  const blogsQuery = useStudentBlogs(user?.id ?? '')
  const createMutation = useCreateStudentBlog(
    user?.id ?? '',
    user?.name ?? 'Student',
  )
  const updateMutation = useUpdateStudentBlog(user?.id ?? '')

  const handleSubmit = async (values: StudentBlogFormValues) => {
    const excerpt =
      values.excerpt?.trim() || values.content.trim().slice(0, 120)
    try {
      if (editingPost) {
        await updateMutation.mutateAsync({
          id: editingPost.id,
          title: values.title,
          category: values.category,
          excerpt,
          content: values.content,
          images: values.images,
          coverImage: values.coverImage,
        })
        setEditingPost(null)
        Alert.alert('Updated', 'Your blog post has been updated.')
      } else {
        await createMutation.mutateAsync({
          title: values.title,
          category: values.category,
          excerpt,
          content: values.content,
          images: values.images,
          coverImage: values.coverImage,
        })
        Alert.alert(
          'Submitted',
          'Your story has been saved and queued per editorial rules.',
        )
      }
    } catch (err) {
      Alert.alert(
        'Save Failed',
        extract_message(err, 'Unable to save your blog post'),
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
          description="Write or update study abroad stories and track editorial review status."
          showBack
        />

        <StudentBlogForm
          editingPost={editingPost}
          isPending={createMutation.isPending || updateMutation.isPending}
          onCancelEdit={() => setEditingPost(null)}
          onSubmit={handleSubmit}
        />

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
                  {extract_message(
                    blogsQuery.error,
                    'Please check your connection and try again.',
                  )}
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
                  Write and submit your first study abroad story using the editor above.
                </Text>
              </View>
            ) : (
              blogs.map((b) => (
                <View key={b.id} style={styles.blogBox}>
                  {b.coverImage ? (
                    <Image
                      source={{ uri: b.coverImage }}
                      style={styles.coverThumb}
                      contentFit="cover"
                      accessibilityLabel={`Cover image for ${b.title}`}
                    />
                  ) : null}
                  <View style={styles.topRow}>
                    <Badge variant="outline">{b.category}</Badge>
                    <StatusBadge status={b.status} />
                  </View>
                  <Text maxFontSizeMultiplier={2} style={styles.blogTitle}>
                    {b.title}
                  </Text>
                  {b.excerpt ? (
                    <Text
                      maxFontSizeMultiplier={2}
                      style={styles.excerpt}
                      numberOfLines={2}
                    >
                      {b.excerpt}
                    </Text>
                  ) : null}
                  <View style={styles.metaRow}>
                    {b.publishedAt ? (
                      <Text maxFontSizeMultiplier={2} style={styles.metaText}>
                        Published {formatDate(b.publishedAt)}
                      </Text>
                    ) : null}
                    {b.images && b.images.length > 0 ? (
                      <Text maxFontSizeMultiplier={2} style={styles.metaText}>
                        {b.images.length} gallery image{b.images.length === 1 ? '' : 's'}
                      </Text>
                    ) : null}
                  </View>
                  {b.rejectionReason ? (
                    <View style={styles.feedbackBox}>
                      <AlertCircle size={15} color={colors.destructive} />
                      <Text maxFontSizeMultiplier={2} style={styles.reject}>
                        Feedback: {b.rejectionReason}
                      </Text>
                    </View>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    style={styles.touchBtn}
                    accessibilityLabel={`Edit blog post ${b.title}`}
                    onPress={() => setEditingPost(b)}
                  >
                    <Pencil size={14} color={colors.foreground} />
                    Edit Post
                  </Button>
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
    gap: 8,
  },
  coverThumb: {
    width: '100%',
    height: 120,
    borderRadius: radii.md,
    backgroundColor: colors.muted,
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
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metaText: { fontSize: 12, fontWeight: '600', color: colors.mutedForeground },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.destructive,
    backgroundColor: colors.card,
  },
  reject: { flex: 1, fontSize: 12.5, lineHeight: 18, color: colors.destructive },
})

