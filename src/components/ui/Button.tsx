import type { ReactNode } from 'react'
import { StyleSheet, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { Button as HeroButton, Spinner, type ButtonRootProps } from 'heroui-native'
import { colors } from '@/theme/tokens'

type Variant = 'primary' | 'accent' | 'outline' | 'secondary' | 'ghost' | 'destructive'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode
  icon?: ReactNode
  variant?: Variant
  size?: Size
  loading?: boolean
  disabled?: boolean
  fullWidth?: boolean
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}

export function Button({
  children,
  icon,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  textStyle,
  onPress,
  accessibilityLabel,
  hitSlop,
  testID,
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading)
  const heroVariant = mapVariant(variant)
  const isDarkPrimary = variant === 'primary'
  const isAccent = variant === 'accent'
  const isLightText = isDarkPrimary || isAccent || variant === 'destructive'

  return (
    <HeroButton
      variant={heroVariant}
      size={size}
      isDisabled={isDisabled}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel ?? (typeof children === 'string' ? children : undefined)}
      hitSlop={hitSlop}
      testID={testID}
      style={[
        styles.base,
        sizeBoxStyles[size],
        fullWidth && styles.fullWidth,
        isDarkPrimary && styles.darkPrimary,
        isAccent && styles.accentPrimary,
        variant === 'secondary' && styles.secondaryBtn,
        variant === 'outline' && styles.outlineBtn,
        style,
      ]}
    >
      {loading ? (
        <Spinner size="sm" color={isLightText ? '#FFFFFF' : colors.foreground} />
      ) : (
        icon ?? null
      )}
      {typeof children === 'string' ? (
        <HeroButton.Label
          numberOfLines={1}
          style={[
            styles.labelBase,
            sizeTextStyles[size],
            isLightText && styles.lightText,
            variant === 'secondary' && styles.secondaryText,
            (variant === 'outline' || variant === 'ghost') && styles.darkText,
            textStyle,
          ]}
        >
          {children}
        </HeroButton.Label>
      ) : (
        children
      )}
    </HeroButton>
  )
}

function mapVariant(variant: Variant): ButtonRootProps['variant'] {
  switch (variant) {
    case 'primary':
    case 'accent':
      return 'primary'
    case 'secondary':
      return 'secondary'
    case 'outline':
      return 'outline'
    case 'ghost':
      return 'ghost'
    case 'destructive':
      return 'danger'
  }
}

const styles = StyleSheet.create({
  base: {
    height: 'auto' as unknown as number,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fullWidth: {
    width: '100%',
  },
  darkPrimary: {
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  accentPrimary: {
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  secondaryBtn: {
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  outlineBtn: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  labelBase: {
    fontWeight: '700',
    textAlign: 'center',
    flexShrink: 1,
  },
  lightText: { color: '#FFFFFF' },
  secondaryText: { color: colors.secondaryForeground },
  darkText: { color: colors.foreground },
})

const sizeBoxStyles: Record<Size, ViewStyle> = {
  sm: { minHeight: 40, paddingHorizontal: 14, paddingVertical: 9 },
  md: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 12 },
  lg: { minHeight: 54, paddingHorizontal: 22, paddingVertical: 14 },
}

const sizeTextStyles: Record<Size, TextStyle> = {
  sm: { fontSize: 13.5, lineHeight: 18 },
  md: { fontSize: 15, lineHeight: 20 },
  lg: { fontSize: 16, lineHeight: 22 },
}
