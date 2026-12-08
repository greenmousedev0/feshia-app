import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import { StyleSheet, Switch, Text, View } from 'react-native'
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
              value={Boolean(field.value)}
              onValueChange={field.onChange}
              trackColor={{ false: colors.input, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
            <Text style={styles.desc}>{description}</Text>
          </View>
          {fieldState.error?.message ? (
            <Text style={styles.error}>{fieldState.error.message}</Text>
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
  error: { fontSize: 12, fontWeight: '500', color: colors.destructive },
})
