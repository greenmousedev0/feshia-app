import { Image } from 'expo-image'
import { StyleSheet, Text, View } from 'react-native'
import { colors, radii } from '@/theme/tokens'

const iconAsset = require('../../../assets/images/icon.png')
const wordmarkAsset = require('../../../assets/images/feshia-wordmark.png')

export function BrandLogo({
  subtitle = 'Edufacts Consulting',
  compact = false,
}: {
  subtitle?: string
  compact?: boolean
}) {
  return (
    <View style={styles.row}>
      <Image
        source={iconAsset}
        style={compact ? styles.markCompact : styles.mark}
        contentFit="cover"
      />
      <View style={styles.wordWrap}>
        <Image
          source={wordmarkAsset}
          style={compact ? styles.wordmarkCompact : styles.wordmark}
          contentFit="contain"
        />
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mark: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
  },
  markCompact: {
    width: 32,
    height: 32,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
  },
  wordWrap: {
    gap: 1,
  },
  wordmark: {
    width: 84,
    height: 24,
  },
  wordmarkCompact: {
    width: 72,
    height: 20,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.mutedForeground,
  },
})
