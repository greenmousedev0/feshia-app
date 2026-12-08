import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { colors, radii } from '@/theme/tokens'

type Variant = 'primary' | 'accent' | 'outline' | 'secondary' | 'ghost' | 'destructive'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends Omit<PressableProps, 'style'> {
  children: ReactNode
  variant?: Variant
  size?: Size
  loading?: boolean
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  style,
  textStyle,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading)
  const vStyle = variantStyles[variant]
  const sStyle = sizeStyles[size]
  const tStyle = variantTextStyles[variant]
  const tsStyle = sizeTextStyles[size]

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        vStyle,
        sStyle,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
      {...props}
    >
      {loading && (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' || variant === 'ghost' || variant === 'secondary' ? colors.foreground : '#FFFFFF'}
        />
      )}
      {typeof children === 'string' ? (
        <Text style={[styles.textBase, tStyle, tsStyle, textStyle]}>{children}</Text>
      ) : (
        children
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  textBase: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },
})

const variantStyles: Record<Variant, ViewStyle> = {
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  accent: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  outline: {
    backgroundColor: colors.card,
    borderColor: colors.border,
  },
  secondary: {
    backgroundColor: colors.secondary,
    borderColor: '#FBCFE8',
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  destructive: {
    backgroundColor: colors.destructive,
    borderColor: colors.destructive,
  },
}

const variantTextStyles: Record<Variant, TextStyle> = {
  primary: { color: colors.primaryForeground },
  accent: { color: colors.accentForeground },
  outline: { color: colors.foreground },
  secondary: { color: colors.secondaryForeground },
  ghost: { color: colors.foreground },
  destructive: { color: colors.destructiveForeground },
}

const sizeStyles: Record<Size, ViewStyle> = {
  sm: { paddingHorizontal: 12, paddingVertical: 8 },
  md: { paddingHorizontal: 16, paddingVertical: 11 },
  lg: { paddingHorizontal: 20, paddingVertical: 14 },
}

const sizeTextStyles: Record<Size, TextStyle> = {
  sm: { fontSize: 13 },
  md: { fontSize: 14 },
  lg: { fontSize: 15 },
}
