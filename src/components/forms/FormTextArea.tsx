import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import type { TextInputProps } from 'react-native'
import { FormField } from '@/components/ui/FormField'
import { TextArea } from '@/components/ui/Input'

export interface FormTextAreaProps<T extends FieldValues>
  extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  control: Control<T>
  name: Path<T>
  label: string
  required?: boolean
  hint?: string
}

export function FormTextArea<T extends FieldValues>({
  control,
  name,
  label,
  required,
  hint,
  ...inputProps
}: FormTextAreaProps<T>) {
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
          <TextArea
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
