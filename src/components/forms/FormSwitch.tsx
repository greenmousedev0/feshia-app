import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import { StyleSheet, Text, View } from 'react-native'
import { FieldError, Switch } from 'heroui-native'
import { colors } from '@/theme/tokens'

export interface FormSwitchProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  description: string
}

export function FormSwitch<T extends FieldValues>({
  control,
  name,
  description,
}: FormSwitchProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <View style={styles.wrap}>
          <View style={styles.row}>
            <Switch
              accessibilityLabel={description}
              isSelected={Boolean(field.value)}
              onSelectedChange={field.onChange}
            />
            <Text style={styles.desc}>{description}</Text>
          </View>
          {fieldState.error?.message ? (
            <FieldError>{fieldState.error.message}</FieldError>
          ) : null}
        </View>
      )}
    />
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 6, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  desc: { flex: 1, fontSize: 12, lineHeight: 17, color: colors.mutedForeground },
})
