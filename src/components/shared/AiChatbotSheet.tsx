import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { AlertTriangle, Bot, Send, UserRoundCheck, X } from 'lucide-react-native'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

const QUICK_PROMPTS = [
  'UK Master’s with WAEC English?',
  'Germany low-tuition requirements',
  'Canada study permit funds',
]

function buildAssistantReply(prompt: string) {
  const q = prompt.toLowerCase()
  if (q.includes('germany')) {
    return {
      content:
        'Public universities in Germany (e.g. TU Munich, RWTH Aachen) generally charge €0–€300 semester contributions. You will need APS/uni-assist verification and a Blocked Account (€11,904/year) for your visa.',
      sources: [{ label: 'Germany Destination Guide', url: 'https://www.daad.de' }],
    }
  }
  if (q.includes('canada')) {
    return {
      content:
        'Canadian study permits require a Letter of Acceptance (LOA) from a DLI, a Provincial Attestation Letter (PAL), and proof of living funds (CAD 20,635+ plus tuition).',
      sources: [{ label: 'IRCC Study Permit Overview', url: 'https://www.canada.ca' }],
    }
  }
  return {
    content:
      'Many UK partner institutions (such as Coventry University and University of Portsmouth) accept WAEC/NECO English C6+ for eligible applicants. Speak with a FESHIA consultant to confirm current entry criteria for your target intake.',
    sources: [{ label: 'FESHIA Cached University Directory', url: 'https://feshia.com' }],
  }
}

export function AiChatbotSheet() {
  const { isChatOpen, closeChat, chatMessages, addChatMessage, openEnquiryModal } = useUiStore()
  const [input, setInput] = useState('')

  const handleSend = (text?: string) => {
    const query = (text ?? input).trim()
    if (!query) return
    addChatMessage({
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
    })
    setInput('')

    const reply = buildAssistantReply(query)
    setTimeout(() => {
      addChatMessage({
        id: `bot-${Date.now()}`,
        role: 'assistant',
        content: reply.content,
        sources: reply.sources,
        showConsultantCta: true,
      })
    }, 250)
  }

  return (
    <Modal
      visible={isChatOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={closeChat}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.botBadge}>
              <Bot size={18} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.headerTitle}>FESHIA AI Assistant</Text>
              <Text style={styles.headerSub}>Grounded study abroad guidance</Text>
            </View>
          </View>
          <Pressable onPress={closeChat} hitSlop={8}>
            <X size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <View style={styles.disclaimer}>
          <AlertTriangle size={14} color={colors.warning} />
          <Text style={styles.disclaimerText}>
            Informational only — AI guidance does not guarantee admission or visa approval.
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.messages}>
          {chatMessages.map((msg) => {
            const isUser = msg.role === 'user'
            return (
              <View
                key={msg.id}
                style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}
              >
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
                    onPress={() => {
                      closeChat()
                      openEnquiryModal({ source: 'AI_CHATBOT' })
                    }}
                  >
                    <UserRoundCheck size={14} color="#FFFFFF" />
                    <Text style={styles.ctaBtnText}>Talk to a Consultant</Text>
                  </Button>
                ) : null}
              </View>
            )
          })}
        </ScrollView>

        <View style={styles.quickWrap}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickScroll}>
            {QUICK_PROMPTS.map((q) => (
              <Pressable key={q} style={styles.quickChip} onPress={() => handleSend(q)}>
                <Text style={styles.quickText}>{q}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.composer}>
          <Input
            style={styles.input}
            placeholder="Ask about tuition, visas, universities..."
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => handleSend()}
          />
          <Pressable style={styles.sendBtn} onPress={() => handleSend()}>
            <Send size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: colors.primary,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  botBadge: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerSub: {
    fontSize: 11,
    color: '#CBD5E1',
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.warningBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.warningBorder,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    color: colors.warning,
  },
  messages: {
    padding: 16,
    gap: 12,
  },
  bubble: {
    maxWidth: '88%',
    borderRadius: radii.xl,
    padding: 14,
    gap: 8,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
  },
  botBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  msgText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.foreground,
  },
  userMsgText: {
    color: '#FFFFFF',
  },
  sourcesWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
  },
  sourceLabel: {
    fontSize: 11,
    color: colors.accent,
    fontWeight: '600',
  },
  ctaBtn: {
    alignSelf: 'flex-start',
  },
  ctaBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  quickWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    paddingVertical: 8,
  },
  quickScroll: {
    paddingHorizontal: 14,
    gap: 8,
  },
  quickChip: {
    backgroundColor: colors.secondary,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  quickText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryForeground,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    paddingBottom: 24,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
