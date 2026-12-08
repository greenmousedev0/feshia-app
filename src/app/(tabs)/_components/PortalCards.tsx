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
          onPress={() => router.push(getDashboardRouteForRole(user.role) as never)}
        >
          <Briefcase size={16} color="#FFFFFF" />
          <Text style={styles.btnText}>Open Role Dashboard</Text>
        </Button>

        <View style={styles.quickRow}>
          <Button
            variant="outline"
            size="sm"
            style={styles.flexBtn}
            onPress={() => router.push('/workspace/notifications')}
          >
            <Bell size={14} color={colors.foreground} />
            <Text style={styles.outlineBtnText}>Notifications</Text>
          </Button>
          <Button
            variant="outline"
            size="sm"
            style={styles.flexBtn}
            onPress={() => router.push('/workspace/profile')}
          >
            <UserCog size={14} color={colors.foreground} />
            <Text style={styles.outlineBtnText}>Profile</Text>
          </Button>
        </View>

        <Button variant="ghost" onPress={onLogout}>
          <LogOut size={15} color={colors.destructive} />
          <Text style={styles.logoutText}>Sign Out</Text>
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
          Preview Student, Customer Rep, Application Admin, Article Admin, and Super Admin mobile workspaces.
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
  profileBody: { paddingTop: 16, gap: 12 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMeta: { flex: 1, gap: 2 },
  userName: { fontSize: 16, fontWeight: '700', color: colors.foreground },
  userEmail: { fontSize: 12.5, color: colors.mutedForeground },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  quickRow: { flexDirection: 'row', gap: 8 },
  flexBtn: { flex: 1 },
  outlineBtnText: { color: colors.foreground, fontSize: 13, fontWeight: '600' },
  logoutText: { color: colors.destructive, fontSize: 13.5, fontWeight: '600' },
  demoCard: { backgroundColor: colors.primary, borderColor: colors.primary },
  demoTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  demoTitle: { color: '#FFFFFF' },
  demoDesc: { color: '#CBD5E1' },
  demoList: { gap: 8 },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: radii.lg,
    padding: 12,
  },
  demoInfo: { flex: 1, gap: 2 },
  demoName: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
  demoEmail: { fontSize: 11.5, color: '#CBD5E1' },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(237, 38, 143, 0.22)',
    borderRadius: radii.full,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  rolePillText: { fontSize: 10, fontWeight: '700', color: '#FBCFE8' },
})
