import { Bot } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { BrandLogo } from '@/components/shared/BrandLogo'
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
        <BrandLogo />
        <Pressable accessibilityLabel="Open AI Assistant" style={styles.chatPill} onPress={onOpenChat}>
          <Bot size={16} color={colors.accent} />
          <Text style={styles.chatPillText}>AI Chat</Text>
        </Pressable>
      </View>

      <View style={styles.heroCard}>
        <Badge variant="accent" style={styles.heroBadge}>
          Global Admissions & AI Discovery
        </Badge>
        <Text style={styles.heroTitle}>{headline}</Text>
        <Text style={styles.heroSub}>{subheadline}</Text>
        <View style={styles.heroActions}>
          <Button variant="accent" fullWidth onPress={onPrimaryPress}>
            {primaryCta}
          </Button>
          <Button
            variant="outline"
            fullWidth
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
  wrap: { gap: 18 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    borderRadius: radii.full,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chatPillText: { fontSize: 13, fontWeight: '700', color: colors.secondaryForeground },
  heroCard: { backgroundColor: colors.primary, borderRadius: 22, padding: 24, gap: 14 },
  heroBadge: { alignSelf: 'flex-start' },
  heroTitle: { fontSize: 24, fontWeight: '800', color: '#FFFFFF', lineHeight: 31 },
  heroSub: { fontSize: 14, lineHeight: 21, color: '#CBD5E1' },
  heroActions: { gap: 10, marginTop: 6 },
  heroOutlineBtn: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderColor: 'rgba(255,255,255,0.28)',
  },
  heroOutlineText: { color: '#FFFFFF' },
})
