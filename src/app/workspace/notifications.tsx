import { useMemo, useState } from 'react'
import { CheckCheck } from 'lucide-react-native'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useRoleNotifications,
} from '@/api/notificationsApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function NotificationsScreen() {
  const { user } = useAuth()
  const query = useRoleNotifications(user?.role)
  const markRead = useMarkNotificationRead(user?.role)
  const markAll = useMarkAllNotificationsRead(user?.role)
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL')

  const items = query.data ?? []
  const unreadCount = useMemo(() => items.filter((n) => !n.isRead).length, [items])
  const visibleItems = useMemo(
    () => (filter === 'UNREAD' ? items.filter((n) => !n.isRead) : items),
    [filter, items],
  )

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
        <ScrollView contentContainerStyle={styles.container}>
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

          {!query.isLoading && !query.isError && items.length > 0 ? (
            <View style={styles.filterRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: filter === 'ALL' }}
                accessibilityLabel={`Show all notifications, ${items.length} total`}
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
                  All ({items.length})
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

          {query.isLoading ? (
            <LoadingState label="Loading notifications..." />
          ) : query.isError ? (
            <EmptyState
              title="Unable to Load Notifications"
              description="We could not fetch your notifications right now. Check your connection and try again."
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
            <EmptyState title="All Caught Up" description="No notifications at the moment." />
          ) : visibleItems.length === 0 ? (
            <EmptyState
              title="No Unread Notifications"
              description="You have reviewed all recent updates."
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
            visibleItems.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ disabled: item.isRead }}
                accessibilityLabel={`${item.isRead ? 'Read' : 'Unread'} notification: ${item.title}. ${item.message}${
                  !item.isRead ? '. Activate to mark as read.' : ''
                }`}
                style={({ pressed }) => [
                  styles.notifPressable,
                  pressed && !item.isRead && styles.pressed,
                ]}
                onPress={() => !item.isRead && markRead.mutate(item.id)}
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
                    {!item.isRead ? (
                      <Text maxFontSizeMultiplier={2} style={styles.tapHint}>
                        Tap to mark as read
                      </Text>
                    ) : null}
                  </CardContent>
                </Card>
              </Pressable>
            ))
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
  pressed: { opacity: 0.85 },
})

