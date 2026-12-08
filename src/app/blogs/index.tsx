import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicBlogs } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDate } from '@/lib/utils'
import { colors } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

export default function BlogsIndexScreen() {
  const router = useRouter()
  const blogsQuery = usePublicBlogs()

  if (blogsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <LoadingState label="Loading articles..." />
      </SafeAreaView>
    )
  }

  if (blogsQuery.isError) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.padded}>
          <ScreenHeader title="FESHIA Blog" showBack />
          <View style={styles.stateWrap}>
            <EmptyState
              title="Unable to load articles"
              description="We could not reach the FESHIA blog feed. Check your connection and try again."
              action={
                <Button
                  variant="accent"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading articles"
                  onPress={() => blogsQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          </View>
        </View>
      </SafeAreaView>
    )
  }

  const blogs = blogsQuery.data ?? []

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.contentColumn}>
          <ScreenHeader
            title="FESHIA Blog"
            description="Approved guides on admissions, scholarships, and life abroad."
            showBack
          />

          {blogs.length === 0 ? (
            <EmptyState
              title="No published articles yet"
              description="Approved admissions guides and student stories will appear here."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  style={styles.touchBtn}
                  accessibilityLabel="Refresh blog articles"
                  onPress={() => blogsQuery.refetch()}
                >
                  Refresh
                </Button>
              }
            />
          ) : (
            <View style={styles.list}>
              {blogs.map((blog) => (
                <Pressable
                  key={blog.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Read article: ${blog.title}`}
                  style={({ pressed }) => [styles.cardPressable, pressed && styles.pressed]}
                  onPress={() => router.push(`/blogs/${blog.slug}`)}
                >
                  <Card>
                    <Image
                      source={{ uri: blog.coverImage }}
                      style={styles.cover}
                      contentFit="cover"
                      accessibilityLabel={`${blog.title} cover image`}
                    />
                    <CardContent style={styles.body}>
                      <View style={styles.topRow}>
                        <Badge variant="secondary">{blog.category}</Badge>
                        <Text style={styles.date} maxFontSizeMultiplier={2}>
                          {formatDate(blog.publishedAt)}
                        </Text>
                      </View>
                      <Text style={styles.title} maxFontSizeMultiplier={2}>
                        {blog.title}
                      </Text>
                      <Text style={styles.excerpt} maxFontSizeMultiplier={2}>
                        {blog.excerpt}
                      </Text>
                      <Text style={styles.author} maxFontSizeMultiplier={2}>
                        By {blog.authorName}
                      </Text>
                    </CardContent>
                  </Card>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  stateWrap: { flex: 1, justifyContent: 'center' },
  container: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  contentColumn: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 14 },
  list: { gap: 14 },
  cardPressable: { minHeight: MIN_TAP },
  cover: { width: '100%', height: 156, backgroundColor: colors.muted },
  body: { paddingTop: 14, gap: 8 },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  date: { fontSize: 12, color: colors.mutedForeground },
  title: {
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 23,
    color: colors.foreground,
  },
  excerpt: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.mutedForeground,
  },
  author: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryForeground,
    marginTop: 2,
  },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})

