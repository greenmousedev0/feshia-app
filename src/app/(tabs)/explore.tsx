import { useRouter } from 'expo-router'
import {
  BookOpen,
  Bot,
  CalendarDays,
  ChevronRight,
  Globe2,
  HelpCircle,
  MessageSquarePlus,
} from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useCmsSection } from '@/api/publicApi'
import { Card, CardContent } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

export default function ExploreScreen() {
  const router = useRouter()
  const { openChat, openEnquiryModal } = useUiStore()
  const aboutQuery = useCmsSection('about_us')
  const contactQuery = useCmsSection('contact_info')

  const links = [
    {
      title: 'Study Destinations',
      sub: 'UK, USA, Canada, Germany, China & Russia guides',
      icon: Globe2,
      onPress: () => router.push('/destinations'),
    },
    {
      title: 'Blogs & Student Stories',
      sub: 'Admissions tips, scholarship alerts & campus guides',
      icon: BookOpen,
      onPress: () => router.push('/blogs'),
    },
    {
      title: 'Events & Info Sessions',
      sub: 'Upcoming webinars, fairs & virtual open days',
      icon: CalendarDays,
      onPress: () => router.push('/events'),
    },
    {
      title: 'Frequently Asked Questions',
      sub: 'Admissions, visas, scholarships & platform help',
      icon: HelpCircle,
      onPress: () => router.push('/faqs'),
    },
    {
      title: 'Talk to a Consultant',
      sub: 'Submit an unauthenticated enquiry & get a reference ID',
      icon: MessageSquarePlus,
      onPress: () => openEnquiryModal({ source: 'TALK_TO_CONSULTANT' }),
    },
    {
      title: 'AI Study Assistant',
      sub: 'Chat with FESHIA AI grounded in cached records',
      icon: Bot,
      onPress: openChat,
    },
  ]

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          eyebrow="Public Resources"
          title="Explore FESHIA"
          description="Destinations, guides, events, FAQs, and direct advisor support."
        />

        <View style={styles.list}>
          {links.map((item) => {
            const Icon = item.icon
            return (
              <Pressable key={item.title} onPress={item.onPress}>
                <Card>
                  <CardContent style={styles.row}>
                    <View style={styles.iconBox}>
                      <Icon size={20} color={colors.accent} />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{item.title}</Text>
                      <Text style={styles.rowSub}>{item.sub}</Text>
                    </View>
                    <ChevronRight size={18} color={colors.mutedForeground} />
                  </CardContent>
                </Card>
              </Pressable>
            )
          })}
        </View>

        {aboutQuery.data ? (
          <Card style={styles.infoCard}>
            <CardContent style={styles.infoBody}>
              <Text style={styles.infoHeading}>About Edufacts / FESHIA</Text>
              <Text style={styles.infoText}>
                {aboutQuery.data.content.mission ??
                  'Edufacts Consulting connects prospective students worldwide with verified universities and structured admissions guidance.'}
              </Text>
            </CardContent>
          </Card>
        ) : null}

        {contactQuery.data ? (
          <Card style={styles.infoCard}>
            <CardContent style={styles.infoBody}>
              <Text style={styles.infoHeading}>Contact Advisory Desk</Text>
              <Text style={styles.infoText}>
                Email: {contactQuery.data.content.email ?? 'admissions@feshia.com'}
              </Text>
              <Text style={styles.infoText}>
                Phone: {contactQuery.data.content.phone ?? '+234 800 337 4420'}
              </Text>
            </CardContent>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingBottom: 40, gap: 18 },
  list: { gap: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingTop: 18,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radii.lg,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 3 },
  rowTitle: { fontSize: 15.5, fontWeight: '700', color: colors.foreground },
  rowSub: { fontSize: 13, lineHeight: 18, color: colors.mutedForeground },
  infoCard: { backgroundColor: colors.muted },
  infoBody: { paddingTop: 18, gap: 8 },
  infoHeading: { fontSize: 15, fontWeight: '700', color: colors.foreground },
  infoText: { fontSize: 13.5, lineHeight: 20, color: colors.mutedForeground },
})
