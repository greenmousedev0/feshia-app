import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { usePublicBlogs } from '@/api/publicApi'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
import { LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { formatDate } from '@/lib/utils'
import { colors } from '@/theme/tokens'

export default function BlogsIndexScreen() {
  const router = useRouter()
  const blogsQuery = usePublicBlogs()

  if (blogsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingState label="Loading articles..." />
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          eyebrow="Editorial & Student Stories"
          title="FESHIA Blog"
          description="Approved guides on admissions, scholarships, and life abroad."
          showBack
        />

        {(blogsQuery.data ?? []).map((blog) => (
          <Pressable key={blog.id} onPress={() => router.push(`/blogs/${blog.slug}`)}>
            <Card>
              <Image source={{ uri: blog.coverImage }} style={styles.cover} contentFit="cover" />
              <CardContent style={styles.body}>
                <View style={styles.topRow}>
                  <Badge variant="secondary">{blog.category}</Badge>
                  <Text style={styles.date}>{formatDate(blog.publishedAt)}</Text>
                </View>
                <Text style={styles.title}>{blog.title}</Text>
                <Text style={styles.excerpt}>{blog.excerpt}</Text>
                <Text style={styles.author}>By {blog.authorName}</Text>
              </CardContent>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 32, gap: 14 },
  cover: { width: '100%', height: 150 },
  body: { paddingTop: 12, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { fontSize: 11.5, color: colors.mutedForeground },
  title: { fontSize: 16, fontWeight: '800', color: colors.foreground },
  excerpt: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
  author: { fontSize: 12, fontWeight: '600', color: colors.accent, marginTop: 2 },
})
