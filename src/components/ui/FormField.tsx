import type { ReactNode } from 'react'
import { Description, FieldError, Label, TextField } from 'heroui-native'

export function FormField({
  label,
  required,
  hint,
  error,
  children,
}: {
  label: string
  required?: boolean
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <TextField isRequired={required} isInvalid={Boolean(error)}>
      <Label isRequired={required} isInvalid={Boolean(error)}>
        {label}
      </Label>
      {children}
      {hint && !error ? <Description>{hint}</Description> : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </TextField>
  )
}
