import type { ReactNode } from 'react'
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { SafeAreaView, type Edge } from 'react-native-safe-area-context'
import { colors } from '@/theme/tokens'

export function KeyboardAwareScreen({
  children,
  edges = ['top', 'bottom'],
  contentStyle,
  bottomOffset = 24,
}: {
  children: ReactNode
  edges?: Edge[]
  contentStyle?: StyleProp<ViewStyle>
  bottomOffset?: number
}) {
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <KeyboardAwareScrollView
        bottomOffset={bottomOffset}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, contentStyle]}
      >
        {children}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 18,
  },
})
