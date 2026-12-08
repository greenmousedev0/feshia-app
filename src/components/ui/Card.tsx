import type { ReactNode } from 'react'
import { StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { Card as HeroCard } from 'heroui-native'
import { colors } from '@/theme/tokens'

export function Card({
  children,
  style,
  className,
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  className?: string
}) {
  return (
    <HeroCard variant="default" className={className} style={[styles.card, style]}>
      {children}
    </HeroCard>
  )
}

export function CardHeader({
  children,
  style,
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  return <HeroCard.Header style={[styles.header, style]}>{children}</HeroCard.Header>
}

export function CardTitle({
  children,
  style,
}: {
  children: ReactNode
  style?: StyleProp<TextStyle>
}) {
  return <HeroCard.Title style={[styles.title, style]}>{children}</HeroCard.Title>
}

export function CardDescription({
  children,
  style,
}: {
  children: ReactNode
  style?: StyleProp<TextStyle>
}) {
  return <HeroCard.Description style={[styles.description, style]}>{children}</HeroCard.Description>
}

export function CardContent({
  children,
  style,
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  return <HeroCard.Body style={[styles.content, style]}>{children}</HeroCard.Body>
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 0,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
    gap: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.cardForeground,
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 4,
  },
})
