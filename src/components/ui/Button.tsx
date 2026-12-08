import type { ReactNode } from 'react'
import { StyleSheet, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { Button as HeroButton, Spinner, type ButtonRootProps } from 'heroui-native'
import { colors } from '@/theme/tokens'

type Variant = 'primary' | 'accent' | 'outline' | 'secondary' | 'ghost' | 'destructive'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode
  variant?: Variant
  size?: Size
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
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
      accessibilityLabel={accessibilityLabel}
      hitSlop={hitSlop}
      testID={testID}
      style={[
        isDarkPrimary && styles.darkPrimary,
        isAccent && styles.accentPrimary,
        variant === 'secondary' && styles.secondaryBtn,
        style,
      ]}
    >
      {loading ? (
        <Spinner size="sm" color={isLightText ? '#FFFFFF' : colors.foreground} />
      ) : null}
      {typeof children === 'string' ? (
        <HeroButton.Label
          style={[
            isLightText && styles.lightText,
            variant === 'secondary' && styles.secondaryText,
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
  darkPrimary: { backgroundColor: colors.primary },
  accentPrimary: { backgroundColor: colors.accent },
  secondaryBtn: { backgroundColor: colors.secondary },
  lightText: { color: '#FFFFFF' },
  secondaryText: { color: colors.secondaryForeground },
})
