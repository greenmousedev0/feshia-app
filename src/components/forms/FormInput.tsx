import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import type { TextInputProps } from 'react-native'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'

export interface FormInputProps<T extends FieldValues>
  extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  control: Control<T>
  name: Path<T>
  label: string
  required?: boolean
  hint?: string
}

export function FormInput<T extends FieldValues>({
  control,
  name,
  label,
  required,
  hint,
  ...inputProps
}: FormInputProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FormField
          label={label}
          required={required}
          hint={hint}
          error={fieldState.error?.message}
        >
          <Input
            accessibilityLabel={label}
            value={(field.value as string) ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            {...inputProps}
          />
        </FormField>
      )}
    />
  )
}
