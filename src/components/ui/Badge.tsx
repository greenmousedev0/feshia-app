import type { ReactNode } from 'react'
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { colors, radii } from '@/theme/tokens'

export type BadgeVariant =
  | 'default'
  | 'accent'
  | 'secondary'
  | 'outline'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'info'

export function Badge({
  children,
  variant = 'default',
  style,
  textStyle,
}: {
  children: ReactNode
  variant?: BadgeVariant
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}) {
  return (
    <View style={[styles.base, variantStyles[variant], style]}>
      <Text style={[styles.text, textStyles[variant], textStyle]} numberOfLines={1}>
        {children}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    borderRadius: radii.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
  },
})

const variantStyles: Record<BadgeVariant, ViewStyle> = {
  default: { backgroundColor: colors.muted, borderColor: colors.border },
  accent: { backgroundColor: colors.secondary, borderColor: '#FBCFE8' },
  secondary: { backgroundColor: colors.secondary, borderColor: '#FBCFE8' },
  outline: { backgroundColor: colors.card, borderColor: colors.border },
  success: { backgroundColor: colors.successBg, borderColor: colors.successBorder },
  warning: { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
  destructive: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  info: { backgroundColor: colors.infoBg, borderColor: colors.infoBorder },
}

const textStyles: Record<BadgeVariant, TextStyle> = {
  default: { color: colors.foreground },
  accent: { color: colors.secondaryForeground },
  secondary: { color: colors.secondaryForeground },
  outline: { color: colors.mutedForeground },
  success: { color: colors.success },
  warning: { color: colors.warning },
  destructive: { color: colors.destructive },
  info: { color: colors.info },
}
