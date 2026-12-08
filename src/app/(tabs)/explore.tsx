import { useRouter } from 'expo-router'
import {
  BookOpen,
  Bot,
  CalendarDays,
  ChevronRight,
  Clock,
  Globe2,
  HelpCircle,
  Mail,
  MapPin,
  MessageSquarePlus,
  Phone,
  type LucideIcon,
} from 'lucide-react-native'
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useCmsSection } from '@/api/publicApi'
import { Card, CardContent } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/StateViews'
import { useUiStore } from '@/store/uiStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

interface ResourceLink {
  title: string
  sub: string
  icon: LucideIcon
  onPress: () => void
}

export default function ExploreScreen() {
  const router = useRouter()
  const { openChat, openEnquiryModal } = useUiStore()
  const aboutQuery = useCmsSection('about_us')
  const contactQuery = useCmsSection('contact_info')

  const discoveryLinks: ResourceLink[] = [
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
  ]

  const supportLinks: ResourceLink[] = [
    {
      title: 'Talk to a Consultant',
      sub: 'Submit an enquiry & receive a reference number',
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

  const aboutContent = aboutQuery.data?.content
  const missionCopy =
    aboutContent?.ourMission ??
    aboutContent?.mission ??
    'Edufacts Consulting connects prospective students worldwide with verified universities and structured admissions guidance.'
  const storyCopy = aboutContent?.ourStory

  const contactContent = contactQuery.data?.content
  const email = contactContent?.email ?? 'admissions@feshia.com'
  const phone = contactContent?.phone ?? '+234 800 338 3228'
  const officeAddress = contactContent?.officeAddress
  const officeHours = contactContent?.officeHours

  const handleOpenLink = (url: string) => {
    Linking.openURL(url).catch(() => {})
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          title="Explore FESHIA"
          description="Destinations, guides, events, FAQs, and direct advisor support."
        />

        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Guides & Discovery</Text>
          <Card>
            <CardContent style={styles.groupContent}>
              {discoveryLinks.map((item, idx) => (
                <ResourceRow key={item.title} item={item} showDivider={idx > 0} />
              ))}
            </CardContent>
          </Card>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Advisor & AI Support</Text>
          <Card>
            <CardContent style={styles.groupContent}>
              {supportLinks.map((item, idx) => (
                <ResourceRow key={item.title} item={item} showDivider={idx > 0} />
              ))}
            </CardContent>
          </Card>
        </View>

        {aboutQuery.data ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>About Edufacts / FESHIA</Text>
            <Card>
              <CardContent style={styles.infoBody}>
                <Text style={styles.infoText}>{missionCopy}</Text>
                {storyCopy ? <Text style={styles.infoSubText}>{storyCopy}</Text> : null}
              </CardContent>
            </Card>
          </View>
        ) : null}

        {contactQuery.data ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>Contact Advisory Desk</Text>
            <Card>
              <CardContent style={styles.groupContent}>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`Email advisory desk at ${email}`}
                  onPress={() => handleOpenLink(`mailto:${email}`)}
                  style={({ pressed }) => [styles.contactRow, pressed && styles.pressed]}
                >
                  <Mail size={16} color={colors.accent} />
                  <View style={styles.contactTextCol}>
                    <Text style={styles.contactLabel}>Email</Text>
                    <Text style={styles.contactValue}>{email}</Text>
                  </View>
                  <ChevronRight size={16} color={colors.mutedForeground} />
                </Pressable>

                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`Call advisory desk at ${phone}`}
                  onPress={() => handleOpenLink(`tel:${phone.replace(/[^+\d]/g, '')}`)}
                  style={({ pressed }) => [
                    styles.contactRow,
                    styles.groupRowBorder,
                    pressed && styles.pressed,
                  ]}
                >
                  <Phone size={16} color={colors.accent} />
                  <View style={styles.contactTextCol}>
                    <Text style={styles.contactLabel}>Phone</Text>
                    <Text style={styles.contactValue}>{phone}</Text>
                  </View>
                  <ChevronRight size={16} color={colors.mutedForeground} />
                </Pressable>

                {officeAddress ? (
                  <View style={[styles.contactStaticRow, styles.groupRowBorder]}>
                    <MapPin size={16} color={colors.mutedForeground} />
                    <View style={styles.contactTextCol}>
                      <Text style={styles.contactLabel}>Office</Text>
                      <Text style={styles.contactMeta}>{officeAddress}</Text>
                    </View>
                  </View>
                ) : null}

                {officeHours ? (
                  <View style={[styles.contactStaticRow, styles.groupRowBorder]}>
                    <Clock size={16} color={colors.mutedForeground} />
                    <View style={styles.contactTextCol}>
                      <Text style={styles.contactLabel}>Hours</Text>
                      <Text style={styles.contactMeta}>{officeHours}</Text>
                    </View>
                  </View>
                ) : null}
              </CardContent>
            </Card>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

function ResourceRow({ item, showDivider }: { item: ResourceLink; showDivider: boolean }) {
  const Icon = item.icon
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.sub}`}
      onPress={item.onPress}
      style={({ pressed }) => [
        styles.groupRow,
        showDivider && styles.groupRowBorder,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.iconBox}>
        <Icon size={18} color={colors.accent} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{item.title}</Text>
        <Text style={styles.rowSub}>{item.sub}</Text>
      </View>
      <ChevronRight size={18} color={colors.mutedForeground} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 20,
  },
  section: { gap: 10 },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.foreground,
    lineHeight: 22,
  },
  groupContent: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
  groupRow: {
    minHeight: Math.max(MIN_TAP, 60),
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  groupRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.foreground, lineHeight: 20 },
  rowSub: { fontSize: 13, lineHeight: 18, color: colors.mutedForeground },
  infoBody: { paddingTop: 16, paddingBottom: 16, gap: 8 },
  infoText: { fontSize: 14, lineHeight: 20, color: colors.foreground },
  infoSubText: { fontSize: 13.5, lineHeight: 19.5, color: colors.mutedForeground },
  contactRow: {
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  contactStaticRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  contactTextCol: { flex: 1, gap: 2 },
  contactLabel: { fontSize: 12, fontWeight: '600', color: colors.mutedForeground },
  contactValue: { fontSize: 14, fontWeight: '600', color: colors.foreground },
  contactMeta: { fontSize: 13.5, lineHeight: 19, color: colors.foreground },
  pressed: { opacity: 0.85 },
})

