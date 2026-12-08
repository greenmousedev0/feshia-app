import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicBlog } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDate } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function BlogDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const blogQuery = usePublicBlog(slug ?? '')

  if (blogQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <LoadingState label="Loading article..." />
      </SafeAreaView>
    )
  }

  if (blogQuery.isError || !blogQuery.data) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.padded}>
          <ScreenHeader title="Article" showBack />
          <View style={styles.stateWrap}>
            <EmptyState
              title="Article Not Found"
              description="This article could not be loaded right now."
              action={
                blogQuery.isError ? (
                  <Button
                    variant="accent"
                    size="sm"
                    style={styles.touchBtn}
                    accessibilityLabel="Retry loading article"
                    onPress={() => blogQuery.refetch()}
                  >
                    Retry
                  </Button>
                ) : undefined
              }
            />
          </View>
        </View>
      </SafeAreaView>
    )
  }

  const post = blogQuery.data
  const paragraphs = post.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.contentColumn}>
          <ScreenHeader title={post.title} showBack />

          <View style={styles.metaCard}>
            <View style={styles.badgeRow}>
              <Badge variant="secondary">{post.category}</Badge>
              <Badge variant="outline">
                {post.authorType === 'ADMIN' ? 'Editorial' : 'Student Story'}
              </Badge>
            </View>
            <Text style={styles.metaText} maxFontSizeMultiplier={2}>
              By {post.authorName} · {formatDate(post.publishedAt)}
            </Text>
          </View>

          <Image
            source={{ uri: post.coverImage }}
            style={styles.cover}
            contentFit="cover"
            accessibilityLabel={`${post.title} cover image`}
          />

          <Card>
            <CardContent style={styles.body}>
              {post.excerpt ? (
                <Text style={styles.lead} maxFontSizeMultiplier={2}>
                  {post.excerpt}
                </Text>
              ) : null}
              <View style={styles.prose}>
                {paragraphs.map((paragraph, idx) => (
                  <Text key={idx} style={styles.content} maxFontSizeMultiplier={2}>
                    {paragraph}
                  </Text>
                ))}
              </View>
            </CardContent>
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  stateWrap: { flex: 1, justifyContent: 'center' },
  container: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 36 },
  contentColumn: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 14 },
  metaCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.mutedForeground,
  },
  cover: {
    width: '100%',
    height: 200,
    borderRadius: radii.xl,
    backgroundColor: colors.muted,
  },
  body: { paddingTop: 18, gap: 14 },
  lead: {
    fontSize: 15.5,
    fontWeight: '600',
    lineHeight: 24,
    color: colors.foreground,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  prose: { gap: 14 },
  content: {
    fontSize: 16,
    lineHeight: 26,
    color: colors.foreground,
  },
  touchBtn: { minHeight: MIN_TAP },
})

