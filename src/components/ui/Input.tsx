import { StyleSheet } from 'react-native'
import {
  Input as HeroInput,
  TextArea as HeroTextArea,
  type InputProps,
  type TextAreaProps,
} from 'heroui-native'
import { colors, radii } from '@/theme/tokens'

export function Input({ style, ...props }: InputProps) {
  return (
    <HeroInput
      variant="primary"
      placeholderTextColor={colors.mutedForeground}
      style={[styles.input, style]}
      {...props}
    />
  )
}

export function TextArea({ style, ...props }: TextAreaProps) {
  return (
    <HeroTextArea
      variant="primary"
      placeholderTextColor={colors.mutedForeground}
      style={[styles.input, styles.textarea, style]}
      {...props}
    />
  )
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    color: colors.foreground,
    fontSize: 14,
  },
  textarea: {
    minHeight: 88,
  },
})
