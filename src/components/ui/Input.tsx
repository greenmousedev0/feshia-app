import { StyleSheet, TextInput, type TextInputProps } from 'react-native'
import { colors, radii } from '@/theme/tokens'

export function Input({ style, ...props }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.mutedForeground}
      style={[styles.input, style]}
      {...props}
    />
  )
}

export function TextArea({ style, ...props }: TextInputProps) {
  return (
    <TextInput
      multiline
      textAlignVertical="top"
      placeholderTextColor={colors.mutedForeground}
      style={[styles.input, styles.textarea, style]}
      {...props}
    />
  )
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.foreground,
  },
  textarea: {
    minHeight: 88,
    paddingTop: 10,
  },
})
