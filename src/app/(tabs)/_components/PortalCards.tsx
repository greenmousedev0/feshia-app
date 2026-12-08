import { useRouter } from 'expo-router'
import {
  Bell,
  Briefcase,
  ChevronRight,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCheck,
  UserCog,
} from 'lucide-react-native'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { getDashboardRouteForRole } from '@/api/authApi'
import type { User, UserRole } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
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

export function DemoAccountsCard({
  accounts,
  onQuickLogin,
}: {
  accounts: User[]
  onQuickLogin: (user: User) => void
}) {
  return (
    <Card style={styles.demoCard}>
      <CardHeader style={styles.demoHeader}>
        <View style={styles.demoTitleRow}>
          <KeyRound size={17} color="#FBCFE8" />
          <CardTitle style={styles.demoTitle}>Demo Role Accounts (1-Click)</CardTitle>
        </View>
        <CardDescription style={styles.demoDesc}>
          Preview Student, Customer Rep, Application Admin, Article Admin, and Super Admin
          workspaces.
        </CardDescription>
      </CardHeader>
      <CardContent style={styles.demoList}>
        {accounts.map((acc) => {
          const roleLabel = formatRoleLabel(acc.role)
          return (
            <Pressable
              key={acc.id}
              accessibilityRole="button"
              accessibilityLabel={`Quick sign in as ${acc.name}, ${roleLabel}`}
              style={({ pressed }) => [styles.demoRow, pressed && styles.pressed]}
              onPress={() => onQuickLogin(acc)}
            >
              <View style={styles.demoInfo}>
                <Text style={styles.demoName} maxFontSizeMultiplier={2}>
                  {acc.name}
                </Text>
                <Text style={styles.demoEmail} maxFontSizeMultiplier={2}>
                  {acc.email}
                </Text>
              </View>
              <View style={styles.demoTrailing}>
                <View style={styles.rolePill}>
                  <ShieldCheck size={12} color="#FBCFE8" />
                  <Text style={styles.rolePillText} maxFontSizeMultiplier={2}>
                    {roleLabel}
                  </Text>
                </View>
                <ChevronRight size={16} color="rgba(255,255,255,0.65)" />
              </View>
            </Pressable>
          )
        })}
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
  demoCard: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  demoHeader: {
    paddingBottom: 10,
  },
  demoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  demoTitle: {
    color: colors.primaryForeground,
  },
  demoDesc: {
    color: 'rgba(255,255,255,0.78)',
  },
  demoList: {
    gap: 10,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    minHeight: MIN_TAP,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  demoInfo: {
    flex: 1,
    minWidth: 160,
    gap: 2,
  },
  demoName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.primaryForeground,
    lineHeight: 20,
  },
  demoEmail: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.78)',
    lineHeight: 17.5,
  },
  demoTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(237, 38, 143, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(251, 207, 232, 0.35)',
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  rolePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FBCFE8',
  },
  pressed: {
    opacity: 0.85,
  },
})
