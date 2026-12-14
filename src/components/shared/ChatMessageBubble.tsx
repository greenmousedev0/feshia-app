import { useRouter } from 'expo-router'
import { ExternalLink, UserRoundCheck } from 'lucide-react-native'
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import type { ChatMessage } from '@/store/uiStore'
import { Button } from '@/components/ui/Button'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export function ChatMessageBubble({
  msg,
  onTalkToConsultant,
  onNavigateSource,
}: {
  msg: ChatMessage
  onTalkToConsultant: () => void
  onNavigateSource?: () => void
}) {
  const router = useRouter()
  const isUser = msg.role === 'user'

  const handleOpenSource = (url: string) => {
    if (url.startsWith('/')) {
      onNavigateSource?.()
      router.push(url as never)
      return
    }
    Linking.openURL(url).catch(() => {})
  }

  return (
    <View style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}>
      <Text style={[styles.msgText, isUser && styles.userMsgText]}>{msg.content}</Text>
      {msg.sources?.length ? (
        <View style={styles.sourcesWrap}>
          <Text style={styles.sourcesHeading}>Sources</Text>
          {msg.sources.map((s, idx) => (
            <Pressable
              key={`${s.label}-${s.url}-${idx}`}
              accessibilityRole="link"
              accessibilityLabel={`Open source ${s.label}`}
              onPress={() => handleOpenSource(s.url)}
              style={({ pressed }) => [styles.sourceRow, pressed && styles.pressed]}
            >
              <Text style={styles.sourceLabel} numberOfLines={2}>
                {s.label}
              </Text>
              <ExternalLink size={13} color={colors.accent} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {msg.showConsultantCta ? (
        <Button
          size="sm"
          variant="accent"
          style={styles.ctaBtn}
          icon={<UserRoundCheck size={14} color="#FFFFFF" />}
          accessibilityLabel="Talk to a Consultant"
          onPress={onTalkToConsultant}
        >
          Talk to a Consultant
        </Button>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '88%', borderRadius: radii.xl, padding: 16, gap: 10 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.primary },
  botBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  msgText: { fontSize: 14, lineHeight: 20, color: colors.foreground },
  userMsgText: { color: '#FFFFFF' },
  sourcesWrap: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, gap: 2 },
  sourcesHeading: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: colors.mutedForeground,
    marginBottom: 2,
  },
  sourceRow: {
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 4,
  },
  sourceLabel: { flex: 1, fontSize: 12, color: colors.accent, fontWeight: '600' },
  ctaBtn: { alignSelf: 'flex-start', minHeight: MIN_TAP },
  pressed: { opacity: 0.8 },
})
