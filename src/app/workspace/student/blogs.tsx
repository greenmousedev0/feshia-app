import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useCreateStudentBlog, useStudentBlogs } from '@/api/studentApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useAuth } from '@/store/authStore'
import { colors } from '@/theme/tokens'
import { StudentBlogForm, type StudentBlogFormValues } from './_components/StudentBlogForm'

export default function StudentBlogsScreen() {
  const { user } = useAuth()
  const blogsQuery = useStudentBlogs(user?.id ?? '')
  const createMutation = useCreateStudentBlog(user?.id ?? '', user?.name ?? 'Student')

  const handleSubmit = async (values: StudentBlogFormValues, submitForReview: boolean) => {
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
  }

  return (
    <RoleGuard allowedRoles={['REGISTERED_STUDENT']}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <ScreenHeader eyebrow="Student Stories" title="My Blogs" showBack />

          <StudentBlogForm isPending={createMutation.isPending} onSubmit={handleSubmit} />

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
  list: { gap: 10 },
  blogBox: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  blogTitle: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  reject: { fontSize: 12, color: colors.destructive },
})
