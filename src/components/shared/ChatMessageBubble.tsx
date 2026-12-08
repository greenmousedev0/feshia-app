import { StyleSheet, Text, View } from 'react-native'
import { UserRoundCheck } from 'lucide-react-native'
import type { ChatMessage } from '@/store/uiStore'
import { Button } from '@/components/ui/Button'
import { colors, radii } from '@/theme/tokens'

export function ChatMessageBubble({
  msg,
  onTalkToConsultant,
}: {
  msg: ChatMessage
  onTalkToConsultant: () => void
}) {
  const isUser = msg.role === 'user'

  return (
    <View style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}>
      <Text style={[styles.msgText, isUser && styles.userMsgText]}>{msg.content}</Text>
      {msg.sources?.length ? (
        <View style={styles.sourcesWrap}>
          {msg.sources.map((s) => (
            <Text key={s.label} style={styles.sourceLabel}>
              Source: {s.label}
            </Text>
          ))}
        </View>
      ) : null}
      {msg.showConsultantCta ? (
        <Button size="sm" variant="accent" style={styles.ctaBtn} onPress={onTalkToConsultant}>
          <UserRoundCheck size={14} color="#FFFFFF" />
          <Text style={styles.ctaBtnText}>Talk to a Consultant</Text>
        </Button>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '88%', borderRadius: radii.xl, padding: 14, gap: 8 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.primary },
  botBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  msgText: { fontSize: 13.5, lineHeight: 20, color: colors.foreground },
  userMsgText: { color: '#FFFFFF' },
  sourcesWrap: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6 },
  sourceLabel: { fontSize: 11, color: colors.accent, fontWeight: '600' },
  ctaBtn: { alignSelf: 'flex-start' },
  ctaBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
})
