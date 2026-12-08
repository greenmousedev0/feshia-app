import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicBlog } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDate } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

export default function BlogDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const blogQuery = usePublicBlog(slug ?? '')

  if (blogQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading article..." />
      </SafeAreaView>
    )
  }

  if (blogQuery.isError || !blogQuery.data) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.padded}>
          <ScreenHeader title="Article" showBack />
          <EmptyState title="Article Not Found" description="This article is unavailable." />
        </View>
      </SafeAreaView>
    )
  }

  const post = blogQuery.data

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader eyebrow={post.category} title={post.title} showBack />
        <Image source={{ uri: post.coverImage }} style={styles.cover} contentFit="cover" />
        <View style={styles.meta}>
          <Badge variant="outline">{post.authorType}</Badge>
          <Text style={styles.metaText}>
            By {post.authorName} · {formatDate(post.publishedAt)}
          </Text>
        </View>
        <Card>
          <CardContent style={styles.body}>
            <Text style={styles.content}>{post.content}</Text>
          </CardContent>
        </Card>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, padding: 16 },
  container: { padding: 16, paddingBottom: 36, gap: 12 },
  cover: { width: '100%', height: 180, borderRadius: radii.xl },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  metaText: { fontSize: 12.5, color: colors.mutedForeground },
  body: { paddingTop: 14 },
  content: { fontSize: 14, lineHeight: 22, color: colors.foreground },
})
