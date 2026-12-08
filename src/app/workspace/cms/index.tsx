import { useMemo, useState } from 'react'
import { Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Calendar, FileText, HelpCircle } from 'lucide-react-native'
import {
  useCmsBlogs,
  useCmsEvents,
  useCmsFaqs,
  useModerateBlog,
  useToggleEventPublish,
  useToggleFaqPublish,
} from '@/api/cmsApi'
import type { BlogStatus } from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate, formatDateTime } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44
const DEFAULT_REJECTION_REASON = 'Needs clearer structure and sources.'

type CmsTab = 'blogs' | 'events' | 'faqs'
type BlogFilter = 'PENDING_REVIEW' | 'ALL' | 'APPROVED' | 'REJECTED'

export default function CmsDashboardScreen() {
  const blogsQuery = useCmsBlogs()
  const eventsQuery = useCmsEvents()
  const faqsQuery = useCmsFaqs()
  const moderateBlog = useModerateBlog()
  const toggleEvent = useToggleEventPublish()
  const toggleFaq = useToggleFaqPublish()

  const [activeTab, setActiveTab] = useState<CmsTab>('blogs')
  const [blogFilter, setBlogFilter] = useState<BlogFilter>('PENDING_REVIEW')
  const [rejectingBlogId, setRejectingBlogId] = useState<string | null>(null)
  const [rejectionReason, setRejectionReason] = useState(DEFAULT_REJECTION_REASON)
  const [pendingBlogId, setPendingBlogId] = useState<string | null>(null)
  const [pendingEventId, setPendingEventId] = useState<string | null>(null)
  const [pendingFaqId, setPendingFaqId] = useState<string | null>(null)

  const blogs = blogsQuery.data ?? []
  const events = eventsQuery.data ?? []
  const faqs = faqsQuery.data ?? []

  const blogCounts = useMemo(() => {
    const counts: Record<BlogStatus, number> = {
      DRAFT: 0,
      PENDING_REVIEW: 0,
      APPROVED: 0,
      REJECTED: 0,
    }
    for (const b of blogs) {
      counts[b.status] = (counts[b.status] ?? 0) + 1
    }
    return counts
  }, [blogs])

  const filteredBlogs = useMemo(() => {
    const priority: Record<BlogStatus, number> = {
      PENDING_REVIEW: 0,
      DRAFT: 1,
      REJECTED: 2,
      APPROVED: 3,
    }
    const list =
      blogFilter === 'ALL' ? blogs : blogs.filter((b) => b.status === blogFilter)
    return [...list].sort((a, b) => priority[a.status] - priority[b.status])
  }, [blogs, blogFilter])

  const publishedEventsCount = useMemo(
    () => events.filter((e) => e.isPublished).length,
    [events],
  )
  const publishedFaqsCount = useMemo(
    () => faqs.filter((f) => f.isPublished).length,
    [faqs],
  )

  const isRefreshing =
    (activeTab === 'blogs' && blogsQuery.isRefetching) ||
    (activeTab === 'events' && eventsQuery.isRefetching) ||
    (activeTab === 'faqs' && faqsQuery.isRefetching)

  const handleRefresh = () => {
    if (activeTab === 'blogs') void blogsQuery.refetch()
    else if (activeTab === 'events') void eventsQuery.refetch()
    else void faqsQuery.refetch()
  }

  const handleApproveBlog = async (blogId: string, title: string) => {
    setPendingBlogId(blogId)
    try {
      await moderateBlog.mutateAsync({
        blogId,
        decision: 'APPROVED',
      })
      if (rejectingBlogId === blogId) {
        setRejectingBlogId(null)
      }
      Alert.alert('Approved', `"${title}" is now live on FESHIA.`)
    } catch (err) {
      Alert.alert(
        'Moderation Failed',
        err instanceof Error ? err.message : 'Unable to approve article. Please try again.',
      )
    } finally {
      setPendingBlogId(null)
    }
  }

  const handleConfirmRejectBlog = async (blogId: string) => {
    setPendingBlogId(blogId)
    try {
      await moderateBlog.mutateAsync({
        blogId,
        decision: 'REJECTED',
        rejectionReason: rejectionReason.trim() || DEFAULT_REJECTION_REASON,
      })
      setRejectingBlogId(null)
      setRejectionReason(DEFAULT_REJECTION_REASON)
      Alert.alert('Rejected', 'Feedback has been recorded on the submission.')
    } catch (err) {
      Alert.alert(
        'Moderation Failed',
        err instanceof Error ? err.message : 'Unable to reject article. Please try again.',
      )
    } finally {
      setPendingBlogId(null)
    }
  }

  const handleToggleEvent = async (eventId: string) => {
    setPendingEventId(eventId)
    try {
      await toggleEvent.mutateAsync(eventId)
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err instanceof Error ? err.message : 'Unable to update event visibility.',
      )
    } finally {
      setPendingEventId(null)
    }
  }

  const handleToggleFaq = async (faqId: string) => {
    setPendingFaqId(faqId)
    try {
      await toggleFaq.mutateAsync(faqId)
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err instanceof Error ? err.message : 'Unable to update FAQ visibility.',
      )
    } finally {
      setPendingFaqId(null)
    }
  }

  const tabs: { key: CmsTab; label: string; count: number; badge?: string }[] = [
    {
      key: 'blogs',
      label: 'Blogs',
      count: blogs.length,
      badge: blogCounts.PENDING_REVIEW > 0 ? `${blogCounts.PENDING_REVIEW} pending` : undefined,
    },
    { key: 'events', label: 'Events', count: events.length },
    { key: 'faqs', label: 'FAQs', count: faqs.length },
  ]

  const blogFilterOptions: { key: BlogFilter; label: string; count: number }[] = [
    { key: 'PENDING_REVIEW', label: 'Pending', count: blogCounts.PENDING_REVIEW },
    { key: 'APPROVED', label: 'Approved', count: blogCounts.APPROVED },
    { key: 'REJECTED', label: 'Rejected', count: blogCounts.REJECTED },
    { key: 'ALL', label: 'All', count: blogs.length },
  ]

  return (
    <RoleGuard allowedRoles={['ARTICLE_ADMIN', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
            />
          }
        >
          <ScreenHeader
            title="Article Admin CMS"
            description="Moderate student blogs, publish events, and manage FAQs."
            showBack
          />

          <View style={styles.summaryStrip}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel} maxFontSizeMultiplier={2}>
                Review Queue
              </Text>
              <Text
                style={[
                  styles.summaryValue,
                  blogCounts.PENDING_REVIEW > 0 && styles.summaryAlertValue,
                ]}
                maxFontSizeMultiplier={2}
              >
                {blogCounts.PENDING_REVIEW} pending
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel} maxFontSizeMultiplier={2}>
                Live Events
              </Text>
              <Text style={styles.summaryValue} maxFontSizeMultiplier={2}>
                {publishedEventsCount}/{events.length}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel} maxFontSizeMultiplier={2}>
                Live FAQs
              </Text>
              <Text style={styles.summaryValue} maxFontSizeMultiplier={2}>
                {publishedFaqsCount}/{faqs.length}
              </Text>
            </View>
          </View>

          <View style={styles.segmentTrack} accessibilityRole="tablist">
            {tabs.map((tab) => {
              const selected = activeTab === tab.key
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${tab.label} tab, ${tab.count} items${tab.badge ? `, ${tab.badge}` : ''}`}
                  style={({ pressed }) => [
                    styles.segmentBtn,
                    selected && styles.segmentBtnActive,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setActiveTab(tab.key)}
                >
                  <Text
                    style={[styles.segmentText, selected && styles.segmentTextActive]}
                    maxFontSizeMultiplier={2}
                  >
                    {tab.label} ({tab.count})
                  </Text>
                </Pressable>
              )
            })}
          </View>

          {activeTab === 'blogs' ? (
            <View style={styles.section}>
              <View style={styles.filterRow}>
                {blogFilterOptions.map((opt) => {
                  const selected = blogFilter === opt.key
                  return (
                    <Pressable
                      key={opt.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Filter blogs by ${opt.label}, ${opt.count} items`}
                      style={({ pressed }) => [
                        styles.filterChip,
                        selected && styles.filterChipActive,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setBlogFilter(opt.key)}
                    >
                      <Text
                        style={[styles.filterText, selected && styles.filterTextActive]}
                        maxFontSizeMultiplier={2}
                      >
                        {opt.label} ({opt.count})
                      </Text>
                    </Pressable>
                  )
                })}
              </View>

              {blogsQuery.isLoading ? (
                <LoadingState label="Loading blog moderation queue..." />
              ) : blogsQuery.isError ? (
                <EmptyState
                  title="Unable to load blog queue"
                  description="We could not fetch submitted articles. Check your connection and retry."
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading blog queue"
                      onPress={() => void blogsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : filteredBlogs.length === 0 ? (
                <EmptyState
                  title={
                    blogFilter === 'PENDING_REVIEW'
                      ? 'Moderation queue is clear'
                      : 'No articles match this filter'
                  }
                  description={
                    blogFilter === 'PENDING_REVIEW'
                      ? 'All student and editorial submissions have been reviewed.'
                      : 'Switch filters to view articles in other moderation states.'
                  }
                  action={
                    blogFilter !== 'ALL' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={styles.touchBtn}
                        accessibilityLabel="Show all articles"
                        onPress={() => setBlogFilter('ALL')}
                      >
                        View All Articles
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <View style={styles.list}>
                  {filteredBlogs.map((blog) => {
                    const isRejecting = rejectingBlogId === blog.id
                    const isMutatingThis = pendingBlogId === blog.id && moderateBlog.isPending
                    return (
                      <Card key={blog.id}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.topRow}>
                            <View style={styles.badgeCluster}>
                              <Badge variant="outline">{blog.authorType}</Badge>
                              <Badge variant="default">{blog.category}</Badge>
                            </View>
                            <StatusBadge status={blog.status} />
                          </View>

                          <View style={styles.titleRow}>
                            <FileText size={16} color={colors.mutedForeground} style={styles.leadingIcon} />
                            <Text style={styles.itemTitle} maxFontSizeMultiplier={2}>
                              {blog.title}
                            </Text>
                          </View>

                          <Text style={styles.itemMeta} maxFontSizeMultiplier={2}>
                            By {blog.authorName}
                            {blog.publishedAt ? ` · Published ${formatDate(blog.publishedAt)}` : ''}
                          </Text>

                          {blog.excerpt ? (
                            <Text style={styles.itemDesc} maxFontSizeMultiplier={2} numberOfLines={3}>
                              {blog.excerpt}
                            </Text>
                          ) : null}

                          {blog.status === 'REJECTED' && blog.rejectionReason ? (
                            <View style={styles.noteBox}>
                              <Text style={styles.noteLabel} maxFontSizeMultiplier={2}>
                                Revision Note
                              </Text>
                              <Text style={styles.noteText} maxFontSizeMultiplier={2}>
                                {blog.rejectionReason}
                              </Text>
                            </View>
                          ) : null}

                          {blog.status === 'PENDING_REVIEW' ? (
                            isRejecting ? (
                              <View style={styles.rejectBox}>
                                <Text style={styles.rejectLabel} maxFontSizeMultiplier={2}>
                                  Rejection Reason
                                </Text>
                                <Input
                                  value={rejectionReason}
                                  onChangeText={setRejectionReason}
                                  placeholder="Explain what needs revision..."
                                  accessibilityLabel={`Rejection reason for ${blog.title}`}
                                  style={styles.rejectInput}
                                />
                                <View style={styles.btns}>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    style={[styles.flexBtn, styles.touchBtn]}
                                    disabled={moderateBlog.isPending}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Cancel rejecting ${blog.title}`}
                                    onPress={() => {
                                      setRejectingBlogId(null)
                                      setRejectionReason(DEFAULT_REJECTION_REASON)
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    style={[styles.flexBtn, styles.touchBtn]}
                                    loading={isMutatingThis}
                                    disabled={moderateBlog.isPending}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Confirm reject ${blog.title}`}
                                    onPress={() => void handleConfirmRejectBlog(blog.id)}
                                  >
                                    Confirm Reject
                                  </Button>
                                </View>
                              </View>
                            ) : (
                              <View style={styles.btns}>
                                <Button
                                  size="sm"
                                  variant="accent"
                                  style={[styles.flexBtn, styles.touchBtn]}
                                  loading={isMutatingThis}
                                  disabled={moderateBlog.isPending}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Approve article ${blog.title}`}
                                  onPress={() => void handleApproveBlog(blog.id, blog.title)}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  style={[styles.flexBtn, styles.touchBtn]}
                                  disabled={moderateBlog.isPending}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Reject article ${blog.title}`}
                                  onPress={() => {
                                    setRejectionReason(DEFAULT_REJECTION_REASON)
                                    setRejectingBlogId(blog.id)
                                  }}
                                >
                                  Reject
                                </Button>
                              </View>
                            )
                          ) : null}
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          ) : null}

          {activeTab === 'events' ? (
            <View style={styles.section}>
              {eventsQuery.isLoading ? (
                <LoadingState label="Loading events..." />
              ) : eventsQuery.isError ? (
                <EmptyState
                  title="Unable to load events"
                  description="We could not retrieve scheduled events. Check your connection and retry."
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading events"
                      onPress={() => void eventsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : events.length === 0 ? (
                <EmptyState
                  title="No events configured"
                  description="Admissions fairs and webinars added to the CMS will appear here for publishing."
                />
              ) : (
                <View style={styles.list}>
                  {events.map((evt) => {
                    const isMutatingThis = pendingEventId === evt.id && toggleEvent.isPending
                    return (
                      <Card key={evt.id}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.topRow}>
                            <View style={styles.badgeCluster}>
                              <Badge variant={evt.isVirtual ? 'secondary' : 'outline'}>
                                {evt.isVirtual ? 'Virtual' : 'In-Person'}
                              </Badge>
                            </View>
                            <StatusBadge status={evt.isPublished ? 'Active' : 'Inactive'} />
                          </View>

                          <View style={styles.titleRow}>
                            <Calendar size={16} color={colors.mutedForeground} style={styles.leadingIcon} />
                            <Text style={styles.itemTitle} maxFontSizeMultiplier={2}>
                              {evt.title}
                            </Text>
                          </View>

                          <Text style={styles.itemMeta} maxFontSizeMultiplier={2}>
                            {formatDateTime(evt.eventDate)} · {evt.locationOrLink}
                          </Text>

                          <Button
                            size="sm"
                            variant={evt.isPublished ? 'outline' : 'primary'}
                            style={styles.touchBtn}
                            fullWidth
                            loading={isMutatingThis}
                            disabled={toggleEvent.isPending}
                            accessibilityRole="button"
                            accessibilityLabel={`${evt.isPublished ? 'Unpublish' : 'Publish'} event ${evt.title}`}
                            onPress={() => void handleToggleEvent(evt.id)}
                          >
                            {evt.isPublished ? 'Unpublish' : 'Publish'}
                          </Button>
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          ) : null}

          {activeTab === 'faqs' ? (
            <View style={styles.section}>
              {faqsQuery.isLoading ? (
                <LoadingState label="Loading FAQs..." />
              ) : faqsQuery.isError ? (
                <EmptyState
                  title="Unable to load FAQs"
                  description="We could not retrieve knowledge base FAQs. Check your connection and retry."
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityLabel="Retry loading FAQs"
                      onPress={() => void faqsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : faqs.length === 0 ? (
                <EmptyState
                  title="No FAQs configured"
                  description="Frequently asked questions will appear here once created."
                />
              ) : (
                <View style={styles.list}>
                  {faqs.map((faq) => {
                    const isMutatingThis = pendingFaqId === faq.id && toggleFaq.isPending
                    return (
                      <Card key={faq.id}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.topRow}>
                            <View style={styles.badgeCluster}>
                              <Badge variant="outline">{faq.category}</Badge>
                            </View>
                            <StatusBadge status={faq.isPublished ? 'Active' : 'Inactive'} />
                          </View>

                          <View style={styles.titleRow}>
                            <HelpCircle size={16} color={colors.mutedForeground} style={styles.leadingIcon} />
                            <Text style={styles.itemTitle} maxFontSizeMultiplier={2}>
                              {faq.question}
                            </Text>
                          </View>

                          <Text style={styles.itemDesc} maxFontSizeMultiplier={2} numberOfLines={3}>
                            {faq.answer}
                          </Text>

                          <Button
                            size="sm"
                            variant={faq.isPublished ? 'outline' : 'primary'}
                            style={styles.touchBtn}
                            fullWidth
                            loading={isMutatingThis}
                            disabled={toggleFaq.isPending}
                            accessibilityRole="button"
                            accessibilityLabel={`${faq.isPublished ? 'Hide' : 'Publish'} FAQ ${faq.question}`}
                            onPress={() => void handleToggleFaq(faq.id)}
                          >
                            {faq.isPublished ? 'Hide FAQ' : 'Publish FAQ'}
                          </Button>
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingTop: 12, paddingBottom: 36, gap: 16 },
  summaryStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  summaryItem: {
    flex: 1,
    minWidth: 88,
    gap: 2,
  },
  summaryDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: colors.border,
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.foreground,
  },
  summaryAlertValue: {
    color: colors.warning,
  },
  segmentTrack: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minWidth: 92,
    minHeight: MIN_TAP,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  segmentTextActive: {
    color: colors.foreground,
    fontWeight: '700',
  },
  section: {
    gap: 12,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  filterTextActive: {
    color: colors.primaryForeground,
    fontWeight: '700',
  },
  list: {
    gap: 12,
  },
  cardBody: {
    paddingTop: 16,
    paddingBottom: 16,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgeCluster: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  leadingIcon: {
    marginTop: 3,
  },
  itemTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '700',
    lineHeight: 21,
    color: colors.foreground,
  },
  itemMeta: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  itemDesc: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.mutedForeground,
  },
  noteBox: {
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 10,
    gap: 2,
  },
  noteLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  noteText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  rejectBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    gap: 10,
    marginTop: 2,
  },
  rejectLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  rejectInput: {
    minHeight: MIN_TAP,
  },
  btns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 2,
  },
  flexBtn: {
    flex: 1,
    minWidth: 120,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  pressed: {
    opacity: 0.85,
  },
})

