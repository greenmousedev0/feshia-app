import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Card as HeroCard, Spinner } from 'heroui-native'
import { ArrowLeft, Inbox } from 'lucide-react-native'
import { colors, radii } from '@/theme/tokens'

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <View style={styles.centered}>
      <Spinner size="lg" color={colors.accent} />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <HeroCard variant="default" style={styles.emptyBox}>
      <View style={styles.emptyIcon}>
        <Inbox size={24} color={colors.accent} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDesc}>{description}</Text>
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </HeroCard>
  )
}

export function ScreenHeader({
  eyebrow,
  title,
  description,
  showBack = false,
  rightAction,
}: {
  eyebrow?: string
  title: string
  description?: string
  showBack?: boolean
  rightAction?: ReactNode
}) {
  const router = useRouter()
  return (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <View style={styles.headerLeft}>
          {showBack ? (
            <Pressable
              accessibilityLabel="Go back"
              style={styles.backBtn}
              onPress={() => router.back()}
              hitSlop={8}
            >
              <ArrowLeft size={18} color={colors.foreground} />
            </Pressable>
          ) : null}
          <View style={styles.headerTitles}>
            {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
            <Text style={styles.title}>{title}</Text>
          </View>
        </View>
        {rightAction}
      </View>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 28,
  },
  loadingText: { fontSize: 14, color: colors.mutedForeground },
  emptyBox: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: radii.full,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.foreground, textAlign: 'center' },
  emptyDesc: { fontSize: 13.5, lineHeight: 20, color: colors.mutedForeground, textAlign: 'center' },
  emptyAction: { marginTop: 10, width: '100%' },
  header: { gap: 8, marginBottom: 16 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitles: { flex: 1, gap: 3 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.9,
    color: colors.accent,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.foreground, lineHeight: 30 },
  description: { fontSize: 14, lineHeight: 20, color: colors.mutedForeground },
})
