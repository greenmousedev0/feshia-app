import type { ReactNode } from 'react'
import { type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { Chip, type ChipColor, type ChipVariant } from 'heroui-native'

export type BadgeVariant =
  | 'default'
  | 'accent'
  | 'secondary'
  | 'outline'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'info'

export function Badge({
  children,
  variant = 'default',
  style,
  textStyle,
}: {
  children: ReactNode
  variant?: BadgeVariant
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}) {
  const { chipVariant, chipColor } = mapChipProps(variant)

  return (
    <Chip variant={chipVariant} color={chipColor} size="sm" style={style}>
      <Chip.Label style={textStyle} numberOfLines={1}>
        {children}
      </Chip.Label>
    </Chip>
  )
}

function mapChipProps(variant: BadgeVariant): {
  chipVariant: ChipVariant
  chipColor: ChipColor
} {
  switch (variant) {
    case 'accent':
    case 'secondary':
    case 'info':
      return { chipVariant: 'soft', chipColor: 'accent' }
    case 'outline':
      return { chipVariant: 'tertiary', chipColor: 'default' }
    case 'success':
      return { chipVariant: 'soft', chipColor: 'success' }
    case 'warning':
      return { chipVariant: 'soft', chipColor: 'warning' }
    case 'destructive':
      return { chipVariant: 'soft', chipColor: 'danger' }
    default:
      return { chipVariant: 'soft', chipColor: 'default' }
  }
}
