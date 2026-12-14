import { useMemo, useState } from 'react'
import { useRouter } from 'expo-router'
import { CheckCheck, ChevronLeft, ChevronRight, Search, X } from 'lucide-react-native'
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { extract_message } from '@/api/client'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useRoleNotifications,
} from '@/api/notificationsApi'
import type { NotificationItem, UserRole } from '@/api/types'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44
const PAGE_LIMIT = 20

function resolveNotificationRoute(
  item: NotificationItem,
  role?: UserRole,
): string | null {
  if (!item.referenceId || !role) return null
  const type = item.type.toUpperCase()
  const refId = encodeURIComponent(item.referenceId)

  if (type.includes('APPOINTMENT')) {
    if (role === 'REGISTERED_STUDENT') return '/workspace/student/appointments'
    if (role === 'CUSTOMER_REP') return '/workspace/crm'
    return null
  }

  if (type.includes('BLOG')) {
    if (role === 'REGISTERED_STUDENT') return '/workspace/student/blogs'
    if (role === 'ARTICLE_ADMIN') return '/workspace/cms'
    return null
  }

  if (type.includes('APPLICATION') || type.includes('HANDOVER') || type.includes('TRANSFER')) {
    if (role === 'APPLICATION_ADMIN') return `/workspace/applications/${refId}`
    if (role === 'REGISTERED_STUDENT') return `/workspace/student/enquiries/${refId}`
    if (role === 'CUSTOMER_REP') return `/workspace/crm/${refId}`
    return null
  }

  if (type.includes('ENQUIRY') || type.includes('LEAD') || type.includes('PAYMENT')) {
    if (role === 'REGISTERED_STUDENT') return `/workspace/student/enquiries/${refId}`
    if (role === 'CUSTOMER_REP') return `/workspace/crm/${refId}`
    if (role === 'APPLICATION_ADMIN') return `/workspace/applications/${refId}`
    return null
  }

  return null
}

export default function NotificationsScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL')

  const query = useRoleNotifications(user?.role, {
    page,
    limit: PAGE_LIMIT,
    search,
  })
  const markRead = useMarkNotificationRead(user?.role)
  const markAll = useMarkAllNotificationsRead(user?.role)

  const items = useMemo(() => query.data?.items ?? [], [query.data?.items])
  const meta = query.data?.meta
  const totalCount = meta?.total ?? items.length
  const unreadCount = meta?.unreadCount ?? 0
  const totalPages = meta?.totalPages ?? 1
  const currentPage = meta?.page ?? page

  const visibleItems = useMemo(
    () => (filter === 'UNREAD' ? items.filter((n) => !n.isRead) : items),
    [filter, items],
  )

  const actionError = markRead.isError
    ? extract_message(markRead.error, 'Could not mark notification as read.')
    : markAll.isError
      ? extract_message(markAll.error, 'Could not mark all notifications as read.')
      : null

  const handlePressNotification = (item: NotificationItem) => {
    if (!item.isRead) {
      markRead.mutate(item.id)
    }
    const targetRoute = resolveNotificationRoute(item, user?.role)
    if (targetRoute) {
      router.push(targetRoute as never)
    }
  }

  return (
    <RoleGuard
      allowedRoles={[
        'REGISTERED_STUDENT',
        'CUSTOMER_REP',
        'APPLICATION_ADMIN',
        'ARTICLE_ADMIN',
        'SUPER_ADMIN',
      ]}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching && !query.isLoading}
              onRefresh={() => {
                void query.refetch()
              }}
              tintColor={colors.accent}
            />
          }
        >
          <ScreenHeader
            title="Notifications"
            description="Advisor updates, workflow handovers, and account alerts."
            showBack
            rightAction={
              <Button
                size="sm"
                variant="outline"
                style={styles.touchBtn}
                icon={<CheckCheck size={14} color={colors.foreground} />}
                loading={markAll.isPending}
                disabled={unreadCount === 0 || query.isLoading}
                accessibilityLabel="Mark all notifications as read"
                onPress={() => markAll.mutate()}
              >
                Mark all
              </Button>
            }
          />

          <View style={styles.searchBar}>
            <Search size={16} color={colors.mutedForeground} />
            <TextInput
              value={search}
              onChangeText={(text) => {
                setSearch(text)
                setPage(1)
              }}
              placeholder="Search notifications..."
              placeholderTextColor={colors.mutedForeground}
              style={styles.searchInput}
              accessibilityLabel="Search notifications"
              returnKeyType="search"
              maxFontSizeMultiplier={2}
            />
            {search.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear notification search"
                style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
                onPress={() => {
                  setSearch('')
                  setPage(1)
                }}
              >
                <X size={16} color={colors.mutedForeground} />
              </Pressable>
            ) : null}
          </View>

          {!query.isLoading && !query.isError && (totalCount > 0 || unreadCount > 0) ? (
            <View style={styles.filterRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: filter === 'ALL' }}
                accessibilityLabel={`Show all notifications, ${totalCount} total`}
                style={({ pressed }) => [
                  styles.filterChip,
                  filter === 'ALL' && styles.filterChipActive,
                  pressed && styles.pressed,
                ]}
                onPress={() => setFilter('ALL')}
              >
                <Text
                  maxFontSizeMultiplier={2}
                  style={[styles.filterText, filter === 'ALL' && styles.filterTextActive]}
                >
                  All ({totalCount})
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: filter === 'UNREAD' }}
                accessibilityLabel={`Show unread notifications, ${unreadCount} unread`}
                style={({ pressed }) => [
                  styles.filterChip,
                  filter === 'UNREAD' && styles.filterChipActive,
                  pressed && styles.pressed,
                ]}
                onPress={() => setFilter('UNREAD')}
              >
                <Text
                  maxFontSizeMultiplier={2}
                  style={[styles.filterText, filter === 'UNREAD' && styles.filterTextActive]}
                >
                  Unread ({unreadCount})
                </Text>
              </Pressable>
            </View>
          ) : null}

          {actionError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text maxFontSizeMultiplier={2} style={styles.errorBannerText}>
                {actionError}
              </Text>
            </View>
          ) : null}

          {query.isLoading ? (
            <LoadingState label="Loading notifications..." />
          ) : query.isError ? (
            <EmptyState
              title="Unable to Load Notifications"
              description={extract_message(
                query.error,
                'We could not fetch your notifications right now. Check your connection and try again.',
              )}
              action={
                <Button
                  variant="accent"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading notifications"
                  onPress={() => query.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : items.length === 0 ? (
            <EmptyState
              title={search.trim().length > 0 ? 'No Matching Notifications' : 'All Caught Up'}
              description={
                search.trim().length > 0
                  ? 'Try a different search keyword or clear the filter.'
                  : 'No notifications at the moment.'
              }
            />
          ) : visibleItems.length === 0 ? (
            <EmptyState
              title="No Unread Notifications"
              description="You have reviewed all notifications on this page."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Show all notifications"
                  onPress={() => setFilter('ALL')}
                >
                  View All Notifications
                </Button>
              }
            />
          ) : (
            <>
              {visibleItems.map((item) => {
                const targetRoute = resolveNotificationRoute(item, user?.role)
                const isInteractive = !item.isRead || Boolean(targetRoute)

                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !isInteractive }}
                    accessibilityLabel={`${item.isRead ? 'Read' : 'Unread'} notification: ${item.title}. ${item.message}${
                      !item.isRead
                        ? '. Activate to mark as read.'
                        : targetRoute
                          ? '. Activate to open details.'
                          : ''
                    }`}
                    style={({ pressed }) => [
                      styles.notifPressable,
                      pressed && isInteractive && styles.pressed,
                    ]}
                    onPress={() => {
                      if (isInteractive) {
                        handlePressNotification(item)
                      }
                    }}
                  >
                    <Card style={!item.isRead ? styles.unreadCard : undefined}>
                      <CardContent style={styles.body}>
                        <View style={styles.topRow}>
                          <Badge variant={item.isRead ? 'outline' : 'secondary'}>
                            {item.isRead ? 'Read' : 'New'}
                          </Badge>
                          <Text maxFontSizeMultiplier={2} style={styles.date}>
                            {formatDateTime(item.createdAt)}
                          </Text>
                        </View>
                        <Text maxFontSizeMultiplier={2} style={styles.title}>
                          {item.title}
                        </Text>
                        <Text maxFontSizeMultiplier={2} style={styles.msg}>
                          {item.message}
                        </Text>
                        {!item.isRead || targetRoute ? (
                          <Text maxFontSizeMultiplier={2} style={styles.tapHint}>
                            {!item.isRead
                              ? targetRoute
                                ? 'Tap to mark as read & view'
                                : 'Tap to mark as read'
                              : 'Tap to view details'}
                          </Text>
                        ) : null}
                      </CardContent>
                    </Card>
                  </Pressable>
                )
              })}

              {totalPages > 1 ? (
                <View style={styles.paginationRow}>
                  <Button
                    size="sm"
                    variant="outline"
                    style={styles.touchBtn}
                    icon={<ChevronLeft size={16} color={colors.foreground} />}
                    disabled={currentPage <= 1 || query.isFetching}
                    accessibilityLabel="Previous notifications page"
                    onPress={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Text maxFontSizeMultiplier={2} style={styles.pageLabel}>
                    Page {currentPage} of {totalPages}
                  </Text>
                  <Button
                    size="sm"
                    variant="outline"
                    style={styles.touchBtn}
                    icon={<ChevronRight size={16} color={colors.foreground} />}
                    disabled={currentPage >= totalPages || query.isFetching}
                    accessibilityLabel="Next notifications page"
                    onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </View>
              ) : null}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingBottom: 36, gap: 14 },
  touchBtn: { minHeight: MIN_TAP },
  searchBar: {
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.md,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    minHeight: MIN_TAP,
    fontSize: 14,
    color: colors.foreground,
    paddingVertical: 8,
  },
  clearBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.accent,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  filterTextActive: {
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  errorBanner: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.destructive,
    backgroundColor: colors.card,
    padding: 12,
  },
  errorBannerText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.destructive,
    fontWeight: '600',
  },
  notifPressable: {
    minHeight: MIN_TAP,
    borderRadius: 18,
  },
  unreadCard: {
    borderColor: colors.accent,
    backgroundColor: colors.secondary,
  },
  body: { paddingTop: 16, gap: 8 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  date: { fontSize: 12, color: colors.mutedForeground },
  title: { fontSize: 15.5, fontWeight: '700', color: colors.foreground, lineHeight: 21 },
  msg: { fontSize: 13.5, lineHeight: 19.5, color: colors.foreground },
  tapHint: { fontSize: 12, fontWeight: '600', color: colors.secondaryForeground, marginTop: 2 },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 6,
  },
  pageLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  pressed: { opacity: 0.85 },
})
