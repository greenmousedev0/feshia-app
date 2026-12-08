import type { LucideIcon } from 'lucide-react-native'
import { StyleSheet, Text, View } from 'react-native'
import { colors, radii } from '@/theme/tokens'
import { Card, CardContent } from './Card'

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string
  value: string | number
  icon: LucideIcon
  hint?: string
}) {
  return (
    <Card style={styles.card}>
      <CardContent style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
          <View style={styles.iconWrap}>
            <Icon size={17} color={colors.accent} />
          </View>
        </View>
        <Text style={styles.value}>{value}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '46%',
  },
  content: {
    padding: 16,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.lg,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.foreground,
  },
  hint: {
    fontSize: 11.5,
    color: colors.mutedForeground,
  },
})
