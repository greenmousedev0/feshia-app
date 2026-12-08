import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import { FormField } from '@/components/ui/FormField'
import { SelectModal, type SelectOption } from '@/components/ui/SelectModal'

export interface FormSelectProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  label: string
  options: SelectOption[]
  placeholder?: string
  modalTitle?: string
  required?: boolean
  hint?: string
}

export function FormSelect<T extends FieldValues>({
  control,
  name,
  label,
  options,
  placeholder,
  modalTitle,
  required,
  hint,
}: FormSelectProps<T>) {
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
          <SelectModal
            title={modalTitle ?? label}
            placeholder={placeholder}
            value={(field.value as string) ?? ''}
            options={options}
            onValueChange={field.onChange}
          />
        </FormField>
      )}
    />
  )
}
