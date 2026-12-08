import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useCmsBlogs,
  useCmsEvents,
  useCmsFaqs,
  useModerateBlog,
  useToggleEventPublish,
  useToggleFaqPublish,
} from '@/api/cmsApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { colors } from '@/theme/tokens'

export default function CmsDashboardScreen() {
  const blogsQuery = useCmsBlogs()
  const eventsQuery = useCmsEvents()
  const faqsQuery = useCmsFaqs()
  const moderateBlog = useModerateBlog()
  const toggleEvent = useToggleEventPublish()
  const toggleFaq = useToggleFaqPublish()

  return (
    <RoleGuard allowedRoles={['ARTICLE_ADMIN', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader
            eyebrow="Content & Editorial"
            title="Article Admin CMS"
            description="Moderate student blogs, publish events, and manage FAQs."
            showBack
          />

          {blogsQuery.isLoading ? (
            <LoadingState label="Loading CMS content..." />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Blog Moderation Queue</CardTitle>
                </CardHeader>
                <CardContent style={styles.list}>
                  {(blogsQuery.data ?? []).map((blog) => (
                    <View key={blog.id} style={styles.box}>
                      <View style={styles.topRow}>
                        <Badge variant="outline">{blog.authorType}</Badge>
                        <StatusBadge status={blog.status} />
                      </View>
                      <Text style={styles.title}>{blog.title}</Text>
                      <Text style={styles.sub}>By {blog.authorName}</Text>
                      {blog.status === 'PENDING_REVIEW' ? (
                        <View style={styles.btns}>
                          <Button
                            size="sm"
                            variant="accent"
                            style={styles.flexBtn}
                            onPress={async () => {
                              await moderateBlog.mutateAsync({
                                blogId: blog.id,
                                decision: 'APPROVED',
                              })
                              Alert.alert('Approved', 'Article is now live on FESHIA.')
                            }}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            style={styles.flexBtn}
                            onPress={() =>
                              moderateBlog.mutate({
                                blogId: blog.id,
                                decision: 'REJECTED',
                                rejectionReason: 'Needs clearer structure and sources.',
                              })
                            }
                          >
                            Reject
                          </Button>
                        </View>
                      ) : null}
                    </View>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Events ({(eventsQuery.data ?? []).length})</CardTitle>
                </CardHeader>
                <CardContent style={styles.list}>
                  {(eventsQuery.data ?? []).map((evt) => (
                    <View key={evt.id} style={styles.box}>
                      <View style={styles.topRow}>
                        <Text style={styles.title}>{evt.title}</Text>
                        <StatusBadge status={evt.isPublished ? 'Active' : 'Inactive'} />
                      </View>
                      <Button
                        size="sm"
                        variant="outline"
                        onPress={() => toggleEvent.mutate(evt.id)}
                      >
                        {evt.isPublished ? 'Unpublish' : 'Publish'}
                      </Button>
                    </View>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>FAQs ({(faqsQuery.data ?? []).length})</CardTitle>
                </CardHeader>
                <CardContent style={styles.list}>
                  {(faqsQuery.data ?? []).map((faq) => (
                    <View key={faq.id} style={styles.box}>
                      <View style={styles.topRow}>
                        <Badge variant="outline">{faq.category}</Badge>
                        <StatusBadge status={faq.isPublished ? 'Active' : 'Inactive'} />
                      </View>
                      <Text style={styles.title}>{faq.question}</Text>
                      <Button
                        size="sm"
                        variant="outline"
                        onPress={() => toggleFaq.mutate(faq.id)}
                      >
                        {faq.isPublished ? 'Hide FAQ' : 'Publish FAQ'}
                      </Button>
                    </View>
                  ))}
                </CardContent>
              </Card>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 36, gap: 14 },
  list: { gap: 10 },
  box: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.foreground },
  sub: { fontSize: 12, color: colors.mutedForeground },
  btns: { flexDirection: 'row', gap: 8, marginTop: 4 },
  flexBtn: { flex: 1 },
})
