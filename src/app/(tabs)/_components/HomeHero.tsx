import { ArrowRight, Bot, Search, Sparkles, X } from 'lucide-react-native'
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export function HomeHero({
  searchQuery,
  onChangeSearch,
  onSubmitSearch,
  onOpenAiSearch,
  onOpenChat,
}: {
  searchQuery: string
  onChangeSearch: (value: string) => void
  onSubmitSearch: () => void
  onOpenAiSearch: () => void
  onOpenChat: () => void
}) {
  const hasQuery = searchQuery.trim().length > 0

  return (
    <View style={styles.wrap}>
      <View style={styles.topBar}>
        <BrandLogo />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open AI Assistant"
          style={({ pressed }) => [styles.chatPill, pressed && styles.pressed]}
          onPress={onOpenChat}
          hitSlop={4}
        >
          <Bot size={16} color={colors.accent} />
          <Text style={styles.chatPillText}>AI Chat</Text>
        </Pressable>
      </View>

      <View style={styles.headingBlock}>
        <Text style={styles.title}>Find your university</Text>
        <Text style={styles.subtitle}>
          Search verified institutions, tuition, and visa pathways across global study destinations.
        </Text>
      </View>

      <View style={styles.searchBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open search page"
          onPress={onSubmitSearch}
          style={styles.searchIconBtn}
          hitSlop={4}
        >
          <Search size={18} color={colors.mutedForeground} />
        </Pressable>
        <TextInput
          value={searchQuery}
          onChangeText={onChangeSearch}
          onSubmitEditing={onSubmitSearch}
          returnKeyType="search"
          placeholder="Search universities, courses, or countries..."
          placeholderTextColor={colors.mutedForeground}
          accessibilityLabel="Search universities, courses, or countries"
          style={styles.searchInput}
          clearButtonMode="never"
        />
        {hasQuery ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => onChangeSearch('')}
            style={styles.iconBtn}
            hitSlop={4}
          >
            <X size={16} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open AI Deep Search"
          onPress={onOpenAiSearch}
          style={({ pressed }) => [styles.aiBtn, pressed && styles.pressed]}
          hitSlop={4}
        >
          <Sparkles size={15} color={colors.accentForeground} />
          <Text style={styles.aiBtnText}>AI</Text>
        </Pressable>
      </View>

      {hasQuery ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View all search results for ${searchQuery.trim()}`}
          onPress={onSubmitSearch}
          style={({ pressed }) => [styles.searchCtaRow, pressed && styles.pressed]}
        >
          <Text style={styles.searchCtaText} numberOfLines={1}>
            View all results for “{searchQuery.trim()}”
          </Text>
          <ArrowRight size={14} color={colors.accent} />
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  chatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: MIN_TAP,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    borderRadius: radii.full,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chatPillText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  headingBlock: {
    gap: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.foreground,
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.mutedForeground,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 54,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.xl,
    paddingLeft: 14,
    paddingRight: 5,
    paddingVertical: 4,
  },
  searchInput: {
    flex: 1,
    minHeight: MIN_TAP,
    fontSize: 14.5,
    color: colors.foreground,
    paddingVertical: 6,
  },
  searchIconBtn: {
    minWidth: 32,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: MIN_TAP,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.lg,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  searchCtaText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
  iconBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: MIN_TAP,
    minWidth: 58,
    paddingHorizontal: 12,
    borderRadius: radii.lg,
    backgroundColor: colors.accent,
  },
  aiBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.accentForeground,
  },
  pressed: {
    opacity: 0.85,
  },
})
