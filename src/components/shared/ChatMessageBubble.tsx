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
        <Button
          size="sm"
          variant="accent"
          style={styles.ctaBtn}
          icon={<UserRoundCheck size={14} color="#FFFFFF" />}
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
  sourcesWrap: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  sourceLabel: { fontSize: 11.5, color: colors.accent, fontWeight: '600' },
  ctaBtn: { alignSelf: 'flex-start' },
})
