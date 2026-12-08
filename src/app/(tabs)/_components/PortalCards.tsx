import { useRouter } from 'expo-router'
import { Bell, Briefcase, KeyRound, LogOut, ShieldCheck, UserCheck, UserCog } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { User } from '@/api/types'
import { getDashboardRouteForRole } from '@/api/authApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { colors, radii } from '@/theme/tokens'

export function ActiveProfileCard({ user, onLogout }: { user: User; onLogout: () => void }) {
  const router = useRouter()

  return (
    <Card style={styles.profileCard}>
      <CardContent style={styles.profileBody}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <UserCheck size={22} color="#FFFFFF" />
          </View>
          <View style={styles.profileMeta}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
          </View>
          <Badge variant="accent">{user.role}</Badge>
        </View>

        <Button
          variant="accent"
          fullWidth
          icon={<Briefcase size={16} color="#FFFFFF" />}
          onPress={() => router.push(getDashboardRouteForRole(user.role) as never)}
        >
          Open Role Dashboard
        </Button>

        <View style={styles.quickRow}>
          <Button
            variant="outline"
            size="sm"
            style={styles.flexBtn}
            icon={<Bell size={14} color={colors.foreground} />}
            onPress={() => router.push('/workspace/notifications')}
          >
            Alerts
          </Button>
          <Button
            variant="outline"
            size="sm"
            style={styles.flexBtn}
            icon={<UserCog size={14} color={colors.foreground} />}
            onPress={() => router.push('/workspace/profile')}
          >
            Profile
          </Button>
        </View>

        <Button
          variant="ghost"
          fullWidth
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
      <CardHeader>
        <View style={styles.demoTitleRow}>
          <KeyRound size={18} color="#F472B6" />
          <CardTitle style={styles.demoTitle}>Demo Role Accounts (1-Click)</CardTitle>
        </View>
        <CardDescription style={styles.demoDesc}>
          Preview Student, Customer Rep, Application Admin, Article Admin, and Super Admin workspaces.
        </CardDescription>
      </CardHeader>
      <CardContent style={styles.demoList}>
        {accounts.map((acc) => (
          <Pressable key={acc.id} style={styles.demoRow} onPress={() => onQuickLogin(acc)}>
            <View style={styles.demoInfo}>
              <Text style={styles.demoName}>{acc.name}</Text>
              <Text style={styles.demoEmail}>{acc.email}</Text>
            </View>
            <View style={styles.rolePill}>
              <ShieldCheck size={12} color="#F9A8D4" />
              <Text style={styles.rolePillText}>{acc.role}</Text>
            </View>
          </Pressable>
        ))}
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  profileCard: { borderColor: '#FBCFE8' },
  profileBody: { paddingTop: 18, gap: 14 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radii.full,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMeta: { flex: 1, gap: 2 },
  userName: { fontSize: 16.5, fontWeight: '700', color: colors.foreground },
  userEmail: { fontSize: 12.5, color: colors.mutedForeground },
  quickRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
  logoutText: { color: colors.destructive },
  demoCard: { backgroundColor: colors.primary, borderColor: colors.primary },
  demoTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  demoTitle: { color: '#FFFFFF' },
  demoDesc: { color: '#CBD5E1' },
  demoList: { gap: 10 },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: radii.lg,
    padding: 14,
  },
  demoInfo: { flex: 1, gap: 2 },
  demoName: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  demoEmail: { fontSize: 12, color: '#CBD5E1' },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(237, 38, 143, 0.22)',
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  rolePillText: { fontSize: 10, fontWeight: '700', color: '#FBCFE8' },
})
