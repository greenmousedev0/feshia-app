import { Bot, GraduationCap } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { colors, radii } from '@/theme/tokens'

export function HomeHero({
  headline,
  subheadline,
  primaryCta,
  secondaryCta,
  onPrimaryPress,
  onSecondaryPress,
  onOpenChat,
}: {
  headline: string
  subheadline: string
  primaryCta: string
  secondaryCta: string
  onPrimaryPress: () => void
  onSecondaryPress: () => void
  onOpenChat: () => void
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <GraduationCap size={18} color="#FFFFFF" />
          </View>
          <View>
            <Text style={styles.brandName}>FESHIA</Text>
            <Text style={styles.brandTag}>Edufacts Consulting</Text>
          </View>
        </View>
        <Pressable accessibilityLabel="Open AI Assistant" style={styles.chatPill} onPress={onOpenChat}>
          <Bot size={15} color={colors.accent} />
          <Text style={styles.chatPillText}>AI Assistant</Text>
        </Pressable>
      </View>

      <View style={styles.heroCard}>
        <Badge variant="accent" style={styles.heroBadge}>
          Global Admissions & AI Discovery
        </Badge>
        <Text style={styles.heroTitle}>{headline}</Text>
        <Text style={styles.heroSub}>{subheadline}</Text>
        <View style={styles.heroActions}>
          <Button variant="accent" style={styles.heroBtn} onPress={onPrimaryPress}>
            {primaryCta}
          </Button>
          <Button
            variant="outline"
            style={styles.heroOutlineBtn}
            textStyle={styles.heroOutlineText}
            onPress={onSecondaryPress}
          >
            {secondaryCta}
          </Button>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 17, fontWeight: '800', color: colors.foreground, letterSpacing: 0.5 },
  brandTag: { fontSize: 11, color: colors.mutedForeground },
  chatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chatPillText: { fontSize: 12, fontWeight: '700', color: colors.secondaryForeground },
  heroCard: { backgroundColor: colors.primary, borderRadius: radii.xl, padding: 20, gap: 12 },
  heroBadge: { alignSelf: 'flex-start' },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', lineHeight: 28 },
  heroSub: { fontSize: 13.5, lineHeight: 20, color: '#CBD5E1' },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  heroBtn: { flex: 1 },
  heroOutlineBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(255,255,255,0.22)',
  },
  heroOutlineText: { color: '#FFFFFF' },
})
