import { CheckCheck } from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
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
import { colors } from '@/theme/tokens'

export default function NotificationsScreen() {
  const { user } = useAuth()
  const query = useRoleNotifications(user?.role)
  const markRead = useMarkNotificationRead(user?.role)
  const markAll = useMarkAllNotificationsRead(user?.role)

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
            eyebrow={user?.role}
            title="Notifications"
            showBack
            rightAction={
              <Button
                size="sm"
                variant="outline"
                loading={markAll.isPending}
                onPress={() => markAll.mutate()}
              >
                <CheckCheck size={14} color={colors.foreground} />
                <Text style={styles.markAllText}>Mark all</Text>
              </Button>
            }
          />

          {query.isLoading ? (
            <LoadingState label="Loading notifications..." />
          ) : (query.data ?? []).length === 0 ? (
            <EmptyState title="All Caught Up" description="No notifications at the moment." />
          ) : (
            (query.data ?? []).map((item) => (
              <Pressable key={item.id} onPress={() => !item.isRead && markRead.mutate(item.id)}>
                <Card style={!item.isRead ? styles.unreadCard : undefined}>
                  <CardContent style={styles.body}>
                    <View style={styles.topRow}>
                      <Badge variant={item.isRead ? 'outline' : 'accent'}>
                        {item.isRead ? 'Read' : 'New'}
                      </Badge>
                      <Text style={styles.date}>{formatDateTime(item.createdAt)}</Text>
                    </View>
                    <Text style={styles.title}>{item.title}</Text>
                    <Text style={styles.msg}>{item.message}</Text>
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
  container: { padding: 16, paddingBottom: 32, gap: 12 },
  markAllText: { fontSize: 12, fontWeight: '600', color: colors.foreground },
  unreadCard: { borderColor: '#F9A8D4', backgroundColor: '#FFF9FC' },
  body: { paddingTop: 14, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { fontSize: 11.5, color: colors.mutedForeground },
  title: { fontSize: 14.5, fontWeight: '700', color: colors.foreground },
  msg: { fontSize: 13, lineHeight: 18, color: colors.mutedForeground },
})
