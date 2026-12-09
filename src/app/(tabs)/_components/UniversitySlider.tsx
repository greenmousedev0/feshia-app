import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { ArrowRight, MapPin } from 'lucide-react-native'
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import type { StudyDestination, University } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44
const SLIDE_GAP = 12

const UNIVERSITY_IMAGE_MAP: Record<string, string> = {
  'uni-ucl':
    'https://images.unsplash.com/photo-1529655683826-aba9b3e77383?auto=format&fit=crop&w=1200&q=80',
  'uni-coventry':
    'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=80',
}

function resolveUniversityImage(
  uni: University,
  destinations: StudyDestination[],
): string | undefined {
  if (uni.logoUrl) return uni.logoUrl
  if (UNIVERSITY_IMAGE_MAP[uni.id]) return UNIVERSITY_IMAGE_MAP[uni.id]
  const normalizedCountry = uni.country.toLowerCase()
  const matched = destinations.find((d) => {
    const shortCountry = d.country.split(' (')[0].toLowerCase()
    return (
      normalizedCountry.includes(shortCountry) ||
      shortCountry.includes(normalizedCountry)
    )
  })
  return matched?.imageUrl ?? destinations[0]?.imageUrl
}

export function UniversityImageSlider({
  universities,
  destinations,
}: {
  universities: University[]
  destinations: StudyDestination[]
}) {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)

  const slides = universities.slice(0, 6)
  const slideWidth = Math.max(260, Math.min(width - 40, 460))
  const snapStep = slideWidth + SLIDE_GAP

  useEffect(() => {
    let mounted = true
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled)
      })
      .catch(() => {})
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
    return () => {
      mounted = false
      sub.remove()
    }
  }, [])

  useEffect(() => {
    setActiveIndex(0)
    scrollRef.current?.scrollTo({ x: 0, animated: false })
  }, [slides.length])

  useEffect(() => {
    if (slides.length <= 1 || isDragging || reduceMotion) return
    const timer = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % slides.length
        scrollRef.current?.scrollTo({ x: next * snapStep, animated: true })
        return next
      })
    }, 5000)
    return () => clearInterval(timer)
  }, [slides.length, isDragging, reduceMotion, snapStep])

  if (slides.length === 0) return null

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x
    const idx = Math.round(offsetX / snapStep)
    const clamped = Math.max(0, Math.min(slides.length - 1, idx))
    setActiveIndex(clamped)
    setIsDragging(false)
  }

  const jumpToSlide = (index: number) => {
    setActiveIndex(index)
    scrollRef.current?.scrollTo({ x: index * snapStep, animated: !reduceMotion })
  }

  return (
    <View style={styles.wrap}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={snapStep}
        snapToAlignment="start"
        disableIntervalMomentum
        onScrollBeginDrag={() => setIsDragging(true)}
        onMomentumScrollEnd={handleScrollEnd}
        onScrollEndDrag={handleScrollEnd}
        contentContainerStyle={styles.track}
      >
        {slides.map((uni) => {
          const imageUri = resolveUniversityImage(uni, destinations)
          const leadProgramme = uni.programmes[0]

          return (
            <Pressable
              key={uni.id}
              accessibilityRole="button"
              accessibilityLabel={`Explore ${uni.name} in ${uni.country}`}
              onPress={() => router.push(`/universities/${uni.id}`)}
              style={({ pressed }) => [
                styles.slideCard,
                { width: slideWidth },
                pressed && styles.pressed,
              ]}
            >
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={styles.slideImage}
                  contentFit="cover"
                />
              ) : (
                <View style={styles.slideImagePlaceholder} />
              )}

              <View style={styles.slideBody}>
                <View style={styles.metaRow}>
                  <View style={styles.locRow}>
                    <MapPin size={13} color={colors.mutedForeground} />
                    <Text style={styles.locText} numberOfLines={1}>
                      {uni.stateProvince ? `${uni.stateProvince} · ${uni.country}` : uni.country}
                    </Text>
                  </View>
                  <Badge variant="secondary">{`${uni.programmes.length} courses`}</Badge>
                </View>

                <View style={styles.titleRow}>
                  <Text style={styles.uniName} numberOfLines={1}>
                    {uni.name}
                  </Text>
                  <ArrowRight size={16} color={colors.accent} />
                </View>

                {leadProgramme ? (
                  <Text style={styles.programmeLine} numberOfLines={1}>
                    {leadProgramme.courseName}
                    {leadProgramme.tuition ? ` · ${leadProgramme.tuition}` : ''}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          )
        })}
      </ScrollView>

      {slides.length > 1 ? (
        <View style={styles.dotsRow} accessibilityRole="tablist" accessibilityLabel="University slides">
          {slides.map((uni, idx) => {
            const active = idx === activeIndex
            return (
              <Pressable
                key={uni.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Show university slide ${idx + 1}: ${uni.name}`}
                onPress={() => jumpToSlide(idx)}
                hitSlop={8}
                style={styles.dotHit}
              >
                <View style={[styles.dot, active && styles.dotActive]} />
              </Pressable>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    gap: 2,
  },
  track: {
    gap: SLIDE_GAP,
    paddingRight: 4,
  },
  slideCard: {
    minHeight: MIN_TAP,
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  slideImage: {
    width: '100%',
    height: 152,
    backgroundColor: colors.muted,
  },
  slideImagePlaceholder: {
    width: '100%',
    height: 152,
    backgroundColor: colors.muted,
  },
  slideBody: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  locRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: colors.mutedForeground,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  uniName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.foreground,
    lineHeight: 22,
  },
  programmeLine: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  dotHit: {
    minWidth: 28,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.full,
    backgroundColor: colors.input,
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.accent,
  },
  pressed: {
    opacity: 0.88,
  },
})
