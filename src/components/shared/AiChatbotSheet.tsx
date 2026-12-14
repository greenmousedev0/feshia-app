import { useRef, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AlertTriangle, Bot, Send, X } from 'lucide-react-native'
import { extract_message } from '@/api/client'
import { DEFAULT_AI_DISCLAIMER, useAiChat } from '@/api/publicApi'
import { useUiStore, type ChatMessage } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'
import { Input } from '@/components/ui/Input'
import { ChatMessageBubble } from './ChatMessageBubble'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const QUICK_PROMPTS = [
  'UK Master’s with WAEC English?',
  'Germany low-tuition requirements',
  'Canada study permit funds',
]

export function AiChatbotSheet() {
  const { isChatOpen, closeChat, chatMessages, addChatMessage, openEnquiryModal } =
    useUiStore()
  const insets = useSafeAreaInsets()
  const [input, setInput] = useState('')
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const [chatError, setChatError] = useState<string | null>(null)
  const listRef = useRef<FlatList<ChatMessage>>(null)
  const msgCounterRef = useRef(0)
  const chatMutation = useAiChat()

  const nextId = (prefix: string) => {
    msgCounterRef.current += 1
    return `${prefix}-${msgCounterRef.current}`
  }

  const handleSend = async (text?: string) => {
    const query = (text ?? input).trim()
    if (!query || chatMutation.isPending) return

    setChatError(null)
    addChatMessage({ id: nextId('user'), role: 'user', content: query })
    if (!text) setInput('')

    try {
      const res = await chatMutation.mutateAsync({
        message: query,
        sessionId,
      })
      if (res.sessionId) {
        setSessionId(res.sessionId)
      }
      addChatMessage({
        id: nextId('bot'),
        role: 'assistant',
        content:
          res.reply ||
          'I could not generate a response right now. Please try rephrasing or speak with a consultant.',
        sources: res.sources,
        showConsultantCta: true,
      })
    } catch (err) {
      setChatError(extract_message(err, 'Unable to reach FESHIA AI right now.'))
    }
  }

  return (
    <Modal
      visible={isChatOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={closeChat}
    >
      <KeyboardAvoidingView
        style={[styles.root, { paddingTop: Math.max(insets.top, 0) }]}
        behavior="padding"
        keyboardVerticalOffset={0}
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close AI assistant"
            onPress={closeChat}
            style={styles.closeBtn}
            hitSlop={4}
          >
            <X size={22} color="#CBD5E1" />
          </Pressable>
        </View>

        <View style={styles.disclaimer} accessibilityRole="text">
          <AlertTriangle size={14} color={colors.warning} />
          <Text style={styles.disclaimerText}>{DEFAULT_AI_DISCLAIMER}</Text>
        </View>

        <FlatList
          ref={listRef}
          data={chatMessages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messages}
          keyboardDismissMode="interactive"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => (
            <ChatMessageBubble
              msg={item}
              onNavigateSource={closeChat}
              onTalkToConsultant={() => {
                closeChat()
                openEnquiryModal({ source: 'AI_CHATBOT' })
              }}
            />
          )}
          ListFooterComponent={
            chatMutation.isPending ? (
              <View style={styles.typingRow}>
                <ActivityIndicator size="small" color={colors.accent} />
                <Text style={styles.typingText}>FESHIA AI is thinking...</Text>
              </View>
            ) : chatError ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText}>{chatError}</Text>
              </View>
            ) : undefined
          }
        />

        <View style={styles.quickWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickScroll}
          >
            {QUICK_PROMPTS.map((q) => (
              <Pressable
                key={q}
                accessibilityRole="button"
                accessibilityLabel={`Ask: ${q}`}
                disabled={chatMutation.isPending}
                style={({ pressed }) => [styles.quickChip, pressed && styles.pressed]}
                onPress={() => handleSend(q)}
              >
                <Text style={styles.quickText}>{q}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Input
            containerClassName="flex-1"
            style={styles.input}
            placeholder="Ask about tuition, visas, universities..."
            accessibilityLabel="Message FESHIA AI Assistant"
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => handleSend()}
            editable={!chatMutation.isPending}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send message"
            disabled={chatMutation.isPending || !input.trim()}
            style={({ pressed }) => [
              styles.sendBtn,
              (chatMutation.isPending || !input.trim()) && styles.sendBtnDisabled,
              pressed && styles.pressed,
            ]}
            onPress={() => handleSend()}
          >
            <Send size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: colors.primary,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  botBadge: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  headerSub: { fontSize: 11, color: '#CBD5E1' },
  closeBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.warningBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.warningBorder,
  },
  disclaimerText: { flex: 1, fontSize: 11.5, lineHeight: 16, color: colors.warning },
  messages: { padding: 16, gap: 12 },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  typingText: { fontSize: 12.5, color: colors.mutedForeground },
  errorBox: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.destructive,
    borderRadius: radii.md,
    padding: 10,
  },
  errorText: { fontSize: 12.5, color: colors.destructive },
  quickWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    paddingVertical: 8,
  },
  quickScroll: { paddingHorizontal: 14, gap: 8 },
  quickChip: {
    minHeight: MIN_TAP,
    justifyContent: 'center',
    backgroundColor: colors.secondary,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  quickText: { fontSize: 12, fontWeight: '600', color: colors.secondaryForeground },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: { flex: 1 },
  sendBtn: {
    width: MIN_TAP,
    height: MIN_TAP,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
})
