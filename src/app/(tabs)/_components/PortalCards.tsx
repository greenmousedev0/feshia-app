import { useRouter } from 'expo-router'
import {
  Bell,
  Briefcase,
  LogOut,
  UserCheck,
  UserCog,
} from 'lucide-react-native'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { getDashboardRouteForRole } from '@/api/authApi'
import type { User, UserRole } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const ROLE_LABELS: Record<UserRole, string> = {
  REGISTERED_STUDENT: 'Student',
  CUSTOMER_REP: 'Customer Rep',
  APPLICATION_ADMIN: 'Application Admin',
  ARTICLE_ADMIN: 'Article Admin',
  SUPER_ADMIN: 'Super Admin',
}

export function formatRoleLabel(role: UserRole): string {
  return ROLE_LABELS[role] ?? role
}

export function ActiveProfileCard({ user, onLogout }: { user: User; onLogout: () => void }) {
  const router = useRouter()
  const roleLabel = formatRoleLabel(user.role)

  return (
    <Card style={styles.profileCard}>
      <CardContent style={styles.profileBody}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <UserCheck size={22} color={colors.secondaryForeground} />
          </View>
          <View style={styles.profileMeta}>
            <Text style={styles.userName} maxFontSizeMultiplier={2}>
              {user.name}
            </Text>
            <Text style={styles.userEmail} maxFontSizeMultiplier={2}>
              {user.email}
            </Text>
          </View>
          <Badge variant="accent">{roleLabel}</Badge>
        </View>

        <Button
          variant="accent"
          fullWidth
          accessibilityLabel={`Open ${roleLabel} dashboard`}
          icon={<Briefcase size={16} color={colors.accentForeground} />}
          onPress={() => router.push(getDashboardRouteForRole(user.role) as never)}
        >
          Open Role Dashboard
        </Button>

        <View style={styles.quickRow}>
          <Button
            variant="outline"
            size="sm"
            style={[styles.flexBtn, styles.touchBtn]}
            accessibilityLabel="View workspace notifications"
            icon={<Bell size={14} color={colors.foreground} />}
            onPress={() => router.push('/workspace/notifications')}
          >
            Alerts
          </Button>
          <Button
            variant="outline"
            size="sm"
            style={[styles.flexBtn, styles.touchBtn]}
            accessibilityLabel="Manage account profile"
            icon={<UserCog size={14} color={colors.foreground} />}
            onPress={() => router.push('/workspace/profile')}
          >
            Profile
          </Button>
        </View>

        <Button
          variant="ghost"
          fullWidth
          accessibilityLabel="Sign out of your account"
          icon={<LogOut size={15} color={colors.destructive} />}
          textStyle={styles.logoutText}
          onPress={onLogout}
        >
          Sign Out
        </Button>
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  profileCard: {
    borderColor: colors.border,
  },
  profileBody: {
    paddingTop: 18,
    gap: 14,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMeta: {
    flex: 1,
    minWidth: 150,
    gap: 2,
  },
  userName: {
    fontSize: 16.5,
    fontWeight: '700',
    color: colors.foreground,
    lineHeight: 22,
  },
  userEmail: {
    fontSize: 13,
    color: colors.mutedForeground,
    lineHeight: 18,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  flexBtn: {
    flex: 1,
    minWidth: 120,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  logoutText: {
    color: colors.destructive,
  },
})
