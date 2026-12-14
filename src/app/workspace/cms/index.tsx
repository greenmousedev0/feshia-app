import { useMemo, useState } from 'react'
import {
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  FileText,
  HelpCircle,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native'
import { extract_message } from '@/api/client'
import {
  useCmsBlogs,
  useCmsEvents,
  useCmsFaqs,
  useCmsSections,
  useCreateCmsEvent,
  useCreateCmsFaq,
  useDeleteCmsBlog,
  useDeleteCmsEvent,
  useDeleteCmsFaq,
  useModerateBlog,
  useReorderCmsFaqs,
  useSaveCmsBlog,
  useToggleEventPublish,
  useToggleFaqPublish,
  useUpdateCmsBlog,
  useUpdateCmsEvent,
  useUpdateCmsFaq,
  useUpdateCmsSection,
  useUpsertCmsSection,
} from '@/api/cmsApi'
import type {
  BlogPost,
  BlogStatus,
  CmsSection,
  EventItem,
  FaqItem,
} from '@/api/types'
import { uploadMediaFile, type UploadFileInput } from '@/api/uploadsApi'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input, TextArea } from '@/components/ui/Input'
import { SelectModal } from '@/components/ui/SelectModal'
import {
  EmptyState,
  LoadingState,
  ScreenHeader,
} from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatDate, formatDateTime } from '@/lib/utils'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44
const DEFAULT_REJECTION_REASON = 'Needs clearer structure and sources.'

type CmsTab = 'blogs' | 'events' | 'faqs' | 'sections'
type BlogFilter = 'PENDING_REVIEW' | 'DRAFT' | 'APPROVED' | 'REJECTED' | 'ALL'

const BLOG_STATUS_OPTIONS: { label: string; value: BlogStatus }[] = [
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Pending Review', value: 'PENDING_REVIEW' },
  { label: 'Approved (Live)', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
]

const FAQ_CATEGORY_OPTIONS: { label: string; value: FaqItem['category'] }[] = [
  { label: 'Admissions', value: 'Admissions' },
  { label: 'Visas', value: 'Visas' },
  { label: 'Scholarships', value: 'Scholarships' },
  { label: 'FESHIA Platform', value: 'FESHIA Platform' },
]

const SECTION_KEY_SUGGESTIONS: { label: string; value: string }[] = [
  { label: 'Home Hero Banner (home_hero)', value: 'home_hero' },
  { label: 'About Us Page (about_us)', value: 'about_us' },
  { label: 'Official Contact Info (contact_info)', value: 'contact_info' },
  { label: 'Our Story (our_story)', value: 'our_story' },
  { label: 'What We Do (what_we_do)', value: 'what_we_do' },
  { label: 'Our Mission (our_mission)', value: 'our_mission' },
  { label: 'Our Vision (our_vision)', value: 'our_vision' },
]

async function pickSingleImageFile(): Promise<UploadFileInput | null> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return new Promise((resolve) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = 'image/*'
      input.onchange = () => {
        const file = input.files?.[0] ?? null
        resolve(file)
      }
      input.click()
    })
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const imagePicker = require('expo-image-picker') as {
      launchImageLibraryAsync?: (opts?: {
        mediaTypes?: string[]
        quality?: number
      }) => Promise<{
        canceled: boolean
        assets?: {
          uri: string
          fileName?: string | null
          mimeType?: string | null
          fileSize?: number
        }[]
      }>
    }
    if (imagePicker?.launchImageLibraryAsync) {
      const res = await imagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      })
      if (res.canceled || !res.assets?.[0]) return null
      const asset = res.assets[0]
      return {
        uri: asset.uri,
        name: asset.fileName || `image-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
        size: asset.fileSize,
      }
    }
  } catch {
    // Fall through to document picker
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const docPicker = require('expo-document-picker') as {
      getDocumentAsync?: (opts?: {
        type?: string
        copyToCacheDirectory?: boolean
      }) => Promise<{
        canceled: boolean
        assets?: { uri: string; name: string; mimeType?: string; size?: number }[]
      }>
    }
    if (docPicker?.getDocumentAsync) {
      const res = await docPicker.getDocumentAsync({
        type: 'image/*',
        copyToCacheDirectory: true,
      })
      if (res.canceled || !res.assets?.[0]) return null
      const asset = res.assets[0]
      return {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'image/jpeg',
        size: asset.size,
      }
    }
  } catch {
    // Fall through to alert
  }

  Alert.alert(
    'Image Picker Unavailable',
    'Image picking is not available in this build. You can paste an image URL directly.',
  )
  return null
}

export default function CmsDashboardScreen() {
  const insets = useSafeAreaInsets()

  const blogsQuery = useCmsBlogs()
  const eventsQuery = useCmsEvents()
  const faqsQuery = useCmsFaqs()
  const sectionsQuery = useCmsSections()

  const saveBlog = useSaveCmsBlog()
  const updateBlog = useUpdateCmsBlog()
  const moderateBlog = useModerateBlog()
  const deleteBlog = useDeleteCmsBlog()

  const createEvent = useCreateCmsEvent()
  const updateEvent = useUpdateCmsEvent()
  const toggleEvent = useToggleEventPublish()
  const deleteEvent = useDeleteCmsEvent()

  const createFaq = useCreateCmsFaq()
  const updateFaq = useUpdateCmsFaq()
  const toggleFaq = useToggleFaqPublish()
  const deleteFaq = useDeleteCmsFaq()
  const reorderFaqs = useReorderCmsFaqs()

  const updateSection = useUpdateCmsSection()
  const upsertSection = useUpsertCmsSection()

  const [activeTab, setActiveTab] = useState<CmsTab>('blogs')
  const [blogFilter, setBlogFilter] = useState<BlogFilter>('PENDING_REVIEW')
  const [rejectingBlogId, setRejectingBlogId] = useState<string | null>(null)
  const [rejectionReason, setRejectionReason] = useState(DEFAULT_REJECTION_REASON)
  const [pendingBlogId, setPendingBlogId] = useState<string | null>(null)
  const [pendingEventId, setPendingEventId] = useState<string | null>(null)
  const [pendingFaqId, setPendingFaqId] = useState<string | null>(null)

  // Blog modal state
  const [blogModalOpen, setBlogModalOpen] = useState(false)
  const [editingBlog, setEditingBlog] = useState<BlogPost | null>(null)
  const [blogTitle, setBlogTitle] = useState('')
  const [blogCategory, setBlogCategory] = useState('Admissions')
  const [blogExcerpt, setBlogExcerpt] = useState('')
  const [blogContent, setBlogContent] = useState('')
  const [blogStatus, setBlogStatus] = useState<BlogStatus>('DRAFT')
  const [blogCoverImage, setBlogCoverImage] = useState('')
  const [blogGalleryImages, setBlogGalleryImages] = useState('')
  const [blogUploadProgress, setBlogUploadProgress] = useState<number | null>(null)

  // Event modal state
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null)
  const [eventTitle, setEventTitle] = useState('')
  const [eventDescription, setEventDescription] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [eventLocationOrLink, setEventLocationOrLink] = useState('')
  const [eventIsVirtual, setEventIsVirtual] = useState(true)
  const [eventIsPublished, setEventIsPublished] = useState(true)
  const [eventImageUrl, setEventImageUrl] = useState('')
  const [eventUploadProgress, setEventUploadProgress] = useState<number | null>(null)

  // FAQ modal state
  const [faqModalOpen, setFaqModalOpen] = useState(false)
  const [editingFaq, setEditingFaq] = useState<FaqItem | null>(null)
  const [faqQuestion, setFaqQuestion] = useState('')
  const [faqAnswer, setFaqAnswer] = useState('')
  const [faqCategory, setFaqCategory] = useState<FaqItem['category']>('Admissions')
  const [faqIsPublished, setFaqIsPublished] = useState(true)

  // Section modal state
  const [sectionModalOpen, setSectionModalOpen] = useState(false)
  const [editingSection, setEditingSection] = useState<CmsSection | null>(null)
  const [sectionKeyInput, setSectionKeyInput] = useState('home_hero')
  const [sectionFields, setSectionFields] = useState<{ key: string; value: string }[]>([])
  const [newFieldKey, setNewFieldKey] = useState('')
  const [newFieldValue, setNewFieldValue] = useState('')

  const blogs = useMemo(() => blogsQuery.data ?? [], [blogsQuery.data])
  const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data])
  const faqs = useMemo(() => faqsQuery.data ?? [], [faqsQuery.data])
  const sections = useMemo(() => sectionsQuery.data ?? [], [sectionsQuery.data])

  const blogCounts = useMemo(() => {
    const counts: Record<BlogStatus, number> = {
      DRAFT: 0,
      PENDING_REVIEW: 0,
      APPROVED: 0,
      REJECTED: 0,
    }
    for (const b of blogs) {
      counts[b.status] = (counts[b.status] ?? 0) + 1
    }
    return counts
  }, [blogs])

  const filteredBlogs = useMemo(() => {
    const priority: Record<BlogStatus, number> = {
      PENDING_REVIEW: 0,
      DRAFT: 1,
      REJECTED: 2,
      APPROVED: 3,
    }
    const list =
      blogFilter === 'ALL' ? blogs : blogs.filter((b) => b.status === blogFilter)
    return [...list].sort((a, b) => priority[a.status] - priority[b.status])
  }, [blogs, blogFilter])

  const publishedEventsCount = useMemo(
    () => events.filter((e) => e.isPublished).length,
    [events],
  )
  const publishedFaqsCount = useMemo(
    () => faqs.filter((f) => f.isPublished).length,
    [faqs],
  )

  const isRefreshing =
    (activeTab === 'blogs' && blogsQuery.isRefetching) ||
    (activeTab === 'events' && eventsQuery.isRefetching) ||
    (activeTab === 'faqs' && faqsQuery.isRefetching) ||
    (activeTab === 'sections' && sectionsQuery.isRefetching)

  const handleRefresh = () => {
    if (activeTab === 'blogs') void blogsQuery.refetch()
    else if (activeTab === 'events') void eventsQuery.refetch()
    else if (activeTab === 'faqs') void faqsQuery.refetch()
    else void sectionsQuery.refetch()
  }

  // -------------------------------------------------------------------------
  // Blog handlers
  // -------------------------------------------------------------------------

  const openCreateBlogModal = () => {
    setEditingBlog(null)
    setBlogTitle('')
    setBlogCategory('Admissions')
    setBlogExcerpt('')
    setBlogContent('')
    setBlogStatus('DRAFT')
    setBlogCoverImage('')
    setBlogGalleryImages('')
    setBlogUploadProgress(null)
    setBlogModalOpen(true)
  }

  const openEditBlogModal = (blog: BlogPost) => {
    setEditingBlog(blog)
    setBlogTitle(blog.title)
    setBlogCategory(blog.category)
    setBlogExcerpt(blog.excerpt)
    setBlogContent(blog.content)
    setBlogStatus(blog.status)
    setBlogCoverImage(blog.coverImage ?? '')
    setBlogGalleryImages((blog.images ?? []).join('\n'))
    setBlogUploadProgress(null)
    setBlogModalOpen(true)
  }

  const handleUploadBlogCover = async () => {
    const file = await pickSingleImageFile()
    if (!file) return
    setBlogUploadProgress(0)
    try {
      const uploaded = await uploadMediaFile(file, {
        folder: 'blogs',
        resourceType: 'image',
        onProgress: setBlogUploadProgress,
      })
      setBlogCoverImage(uploaded.secure_url)
    } catch (err) {
      Alert.alert(
        'Upload Failed',
        extract_message(err, 'Unable to upload cover image.'),
      )
    } finally {
      setBlogUploadProgress(null)
    }
  }

  const handleSaveBlogForm = async () => {
    if (!blogTitle.trim() || !blogContent.trim() || !blogCategory.trim()) {
      Alert.alert('Missing Fields', 'Title, category, and content are required.')
      return
    }
    const parsedImages = blogGalleryImages
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)

    try {
      if (editingBlog) {
        await updateBlog.mutateAsync({
          blogId: editingBlog.id,
          title: blogTitle,
          category: blogCategory,
          excerpt: blogExcerpt,
          content: blogContent,
          status: blogStatus,
          coverImage: blogCoverImage,
          images: parsedImages.length > 0 ? parsedImages : undefined,
        })
        Alert.alert('Updated', 'Article changes have been saved.')
      } else {
        await saveBlog.mutateAsync({
          title: blogTitle,
          category: blogCategory,
          excerpt: blogExcerpt,
          content: blogContent,
          status: blogStatus,
          coverImage: blogCoverImage,
          images: parsedImages.length > 0 ? parsedImages : undefined,
        })
        Alert.alert('Created', 'New article has been saved.')
      }
      setBlogModalOpen(false)
    } catch (err) {
      Alert.alert('Save Failed', extract_message(err, 'Unable to save article.'))
    }
  }

  const handleDeleteBlog = (blog: BlogPost) => {
    Alert.alert(
      'Delete Article',
      `Are you sure you want to delete "${blog.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setPendingBlogId(blog.id)
            try {
              await deleteBlog.mutateAsync(blog.id)
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                extract_message(err, 'Unable to delete article.'),
              )
            } finally {
              setPendingBlogId(null)
            }
          },
        },
      ],
    )
  }

  const handleApproveBlog = async (blogId: string, title: string) => {
    setPendingBlogId(blogId)
    try {
      await moderateBlog.mutateAsync({
        blogId,
        decision: 'APPROVED',
      })
      if (rejectingBlogId === blogId) {
        setRejectingBlogId(null)
      }
      Alert.alert('Approved', `"${title}" is now live on FESHIA.`)
    } catch (err) {
      Alert.alert(
        'Moderation Failed',
        extract_message(err, 'Unable to approve article. Please try again.'),
      )
    } finally {
      setPendingBlogId(null)
    }
  }

  const handleConfirmRejectBlog = async (blogId: string) => {
    setPendingBlogId(blogId)
    try {
      await moderateBlog.mutateAsync({
        blogId,
        decision: 'REJECTED',
        rejectionReason: rejectionReason.trim() || DEFAULT_REJECTION_REASON,
      })
      setRejectingBlogId(null)
      setRejectionReason(DEFAULT_REJECTION_REASON)
      Alert.alert('Rejected', 'Feedback has been recorded on the submission.')
    } catch (err) {
      Alert.alert(
        'Moderation Failed',
        extract_message(err, 'Unable to reject article. Please try again.'),
      )
    } finally {
      setPendingBlogId(null)
    }
  }

  // -------------------------------------------------------------------------
  // Event handlers
  // -------------------------------------------------------------------------

  const openCreateEventModal = () => {
    setEditingEvent(null)
    setEventTitle('')
    setEventDescription('')
    setEventDate(new Date(Date.now() + 7 * 86_400_000).toISOString())
    setEventLocationOrLink('')
    setEventIsVirtual(true)
    setEventIsPublished(true)
    setEventImageUrl('')
    setEventUploadProgress(null)
    setEventModalOpen(true)
  }

  const openEditEventModal = (evt: EventItem) => {
    setEditingEvent(evt)
    setEventTitle(evt.title)
    setEventDescription(evt.description)
    setEventDate(evt.eventDate)
    setEventLocationOrLink(evt.locationOrLink)
    setEventIsVirtual(evt.isVirtual)
    setEventIsPublished(evt.isPublished)
    setEventImageUrl(evt.imageUrl ?? '')
    setEventUploadProgress(null)
    setEventModalOpen(true)
  }

  const handleUploadEventImage = async () => {
    const file = await pickSingleImageFile()
    if (!file) return
    setEventUploadProgress(0)
    try {
      const uploaded = await uploadMediaFile(file, {
        folder: 'events',
        resourceType: 'image',
        onProgress: setEventUploadProgress,
      })
      setEventImageUrl(uploaded.secure_url)
    } catch (err) {
      Alert.alert(
        'Upload Failed',
        extract_message(err, 'Unable to upload event banner.'),
      )
    } finally {
      setEventUploadProgress(null)
    }
  }

  const handleSaveEventForm = async () => {
    if (
      !eventTitle.trim() ||
      !eventDescription.trim() ||
      !eventDate.trim() ||
      !eventLocationOrLink.trim()
    ) {
      Alert.alert(
        'Missing Fields',
        'Title, description, date/time, and location or link are required.',
      )
      return
    }
    try {
      if (editingEvent) {
        await updateEvent.mutateAsync({
          eventId: editingEvent.id,
          title: eventTitle,
          description: eventDescription,
          eventDate: eventDate.trim(),
          locationOrLink: eventLocationOrLink,
          isVirtual: eventIsVirtual,
          isPublished: eventIsPublished,
          imageUrl: eventImageUrl,
        })
        Alert.alert('Updated', 'Event details have been saved.')
      } else {
        await createEvent.mutateAsync({
          title: eventTitle,
          description: eventDescription,
          eventDate: eventDate.trim(),
          locationOrLink: eventLocationOrLink,
          isVirtual: eventIsVirtual,
          isPublished: eventIsPublished,
          imageUrl: eventImageUrl,
        })
        Alert.alert('Created', 'Event has been created.')
      }
      setEventModalOpen(false)
    } catch (err) {
      Alert.alert('Save Failed', extract_message(err, 'Unable to save event.'))
    }
  }

  const handleToggleEvent = async (evt: EventItem) => {
    setPendingEventId(evt.id)
    try {
      await toggleEvent.mutateAsync({
        eventId: evt.id,
        isPublished: !evt.isPublished,
      })
    } catch (err) {
      Alert.alert(
        'Update Failed',
        extract_message(err, 'Unable to update event visibility.'),
      )
    } finally {
      setPendingEventId(null)
    }
  }

  const handleDeleteEvent = (evt: EventItem) => {
    Alert.alert(
      'Delete Event',
      `Are you sure you want to delete "${evt.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setPendingEventId(evt.id)
            try {
              await deleteEvent.mutateAsync(evt.id)
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                extract_message(err, 'Unable to delete event.'),
              )
            } finally {
              setPendingEventId(null)
            }
          },
        },
      ],
    )
  }

  // -------------------------------------------------------------------------
  // FAQ handlers
  // -------------------------------------------------------------------------

  const openCreateFaqModal = () => {
    setEditingFaq(null)
    setFaqQuestion('')
    setFaqAnswer('')
    setFaqCategory('Admissions')
    setFaqIsPublished(true)
    setFaqModalOpen(true)
  }

  const openEditFaqModal = (faq: FaqItem) => {
    setEditingFaq(faq)
    setFaqQuestion(faq.question)
    setFaqAnswer(faq.answer)
    setFaqCategory(faq.category)
    setFaqIsPublished(faq.isPublished)
    setFaqModalOpen(true)
  }

  const handleSaveFaqForm = async () => {
    if (!faqQuestion.trim() || !faqAnswer.trim()) {
      Alert.alert('Missing Fields', 'Question and answer are required.')
      return
    }
    try {
      if (editingFaq) {
        await updateFaq.mutateAsync({
          faqId: editingFaq.id,
          question: faqQuestion,
          answer: faqAnswer,
          category: faqCategory,
          isPublished: faqIsPublished,
        })
        Alert.alert('Updated', 'FAQ has been updated.')
      } else {
        await createFaq.mutateAsync({
          question: faqQuestion,
          answer: faqAnswer,
          category: faqCategory,
          isPublished: faqIsPublished,
          sortOrder: faqs.length + 1,
        })
        Alert.alert('Created', 'FAQ has been added.')
      }
      setFaqModalOpen(false)
    } catch (err) {
      Alert.alert('Save Failed', extract_message(err, 'Unable to save FAQ.'))
    }
  }

  const handleToggleFaq = async (faq: FaqItem) => {
    setPendingFaqId(faq.id)
    try {
      await toggleFaq.mutateAsync({
        faqId: faq.id,
        isPublished: !faq.isPublished,
      })
    } catch (err) {
      Alert.alert(
        'Update Failed',
        extract_message(err, 'Unable to update FAQ visibility.'),
      )
    } finally {
      setPendingFaqId(null)
    }
  }

  const handleMoveFaq = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= faqs.length) return
    const nextList = [...faqs]
    const [moved] = nextList.splice(index, 1)
    nextList.splice(targetIndex, 0, moved)

    const items = nextList.map((item, idx) => ({
      id: item.id,
      sortOrder: idx + 1,
    }))

    setPendingFaqId(moved.id)
    try {
      await reorderFaqs.mutateAsync(items)
    } catch (err) {
      Alert.alert(
        'Reorder Failed',
        extract_message(err, 'Unable to reorder FAQs.'),
      )
    } finally {
      setPendingFaqId(null)
    }
  }

  const handleDeleteFaq = (faq: FaqItem) => {
    Alert.alert(
      'Delete FAQ',
      `Are you sure you want to delete "${faq.question}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setPendingFaqId(faq.id)
            try {
              await deleteFaq.mutateAsync(faq.id)
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                extract_message(err, 'Unable to delete FAQ.'),
              )
            } finally {
              setPendingFaqId(null)
            }
          },
        },
      ],
    )
  }

  // -------------------------------------------------------------------------
  // CMS Section handlers
  // -------------------------------------------------------------------------

  const openUpsertSectionModal = () => {
    setEditingSection(null)
    setSectionKeyInput('home_hero')
    setSectionFields([
      { key: 'title', value: '' },
      { key: 'subtitle', value: '' },
    ])
    setNewFieldKey('')
    setNewFieldValue('')
    setSectionModalOpen(true)
  }

  const openEditSectionModal = (section: CmsSection) => {
    setEditingSection(section)
    setSectionKeyInput(section.sectionKey)
    const entries = Object.entries(section.content).map(([key, value]) => ({
      key,
      value,
    }))
    setSectionFields(entries.length > 0 ? entries : [{ key: 'body', value: '' }])
    setNewFieldKey('')
    setNewFieldValue('')
    setSectionModalOpen(true)
  }

  const handleAddSectionField = () => {
    const trimmedKey = newFieldKey.trim()
    if (!trimmedKey) {
      Alert.alert('Missing Key', 'Enter a field key name first.')
      return
    }
    if (sectionFields.some((f) => f.key === trimmedKey)) {
      Alert.alert('Duplicate Key', `Field "${trimmedKey}" already exists.`)
      return
    }
    setSectionFields((prev) => [
      ...prev,
      { key: trimmedKey, value: newFieldValue },
    ])
    setNewFieldKey('')
    setNewFieldValue('')
  }

  const handleSaveSectionForm = async () => {
    const cleanKey = sectionKeyInput.trim()
    if (!cleanKey) {
      Alert.alert('Missing Key', 'Section key is required.')
      return
    }
    const contentRecord: Record<string, string> = {}
    for (const field of sectionFields) {
      if (field.key.trim()) {
        contentRecord[field.key.trim()] = field.value
      }
    }

    try {
      if (editingSection) {
        await updateSection.mutateAsync({
          sectionKey: editingSection.sectionKey,
          content: contentRecord,
        })
        Alert.alert('Updated', `"${editingSection.title}" has been updated.`)
      } else {
        await upsertSection.mutateAsync({
          sectionKey: cleanKey,
          content: contentRecord,
        })
        Alert.alert('Saved', `Section "${cleanKey}" has been saved.`)
      }
      setSectionModalOpen(false)
    } catch (err) {
      Alert.alert(
        'Save Failed',
        extract_message(err, 'Unable to save CMS section.'),
      )
    }
  }

  const tabs: { key: CmsTab; label: string; count: number; badge?: string }[] = [
    {
      key: 'blogs',
      label: 'Blogs',
      count: blogs.length,
      badge:
        blogCounts.PENDING_REVIEW > 0
          ? `${blogCounts.PENDING_REVIEW} pending`
          : undefined,
    },
    { key: 'events', label: 'Events', count: events.length },
    { key: 'faqs', label: 'FAQs', count: faqs.length },
    { key: 'sections', label: 'Sections', count: sections.length },
  ]

  const blogFilterOptions: { key: BlogFilter; label: string; count: number }[] = [
    { key: 'PENDING_REVIEW', label: 'Pending', count: blogCounts.PENDING_REVIEW },
    { key: 'DRAFT', label: 'Draft', count: blogCounts.DRAFT },
    { key: 'APPROVED', label: 'Approved', count: blogCounts.APPROVED },
    { key: 'REJECTED', label: 'Rejected', count: blogCounts.REJECTED },
    { key: 'ALL', label: 'All', count: blogs.length },
  ]

  return (
    <RoleGuard allowedRoles={['ARTICLE_ADMIN', 'SUPER_ADMIN']}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
            />
          }
        >
          <ScreenHeader
            title="Article Admin CMS"
            description="Moderate student blogs, publish events, manage FAQs, and edit public CMS sections."
            showBack
          />

          <View style={styles.summaryStrip}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel} maxFontSizeMultiplier={2}>
                Review Queue
              </Text>
              <Text
                style={[
                  styles.summaryValue,
                  blogCounts.PENDING_REVIEW > 0 && styles.summaryAlertValue,
                ]}
                maxFontSizeMultiplier={2}
              >
                {blogCounts.PENDING_REVIEW} pending
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel} maxFontSizeMultiplier={2}>
                Live Events
              </Text>
              <Text style={styles.summaryValue} maxFontSizeMultiplier={2}>
                {publishedEventsCount}/{events.length}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel} maxFontSizeMultiplier={2}>
                Live FAQs
              </Text>
              <Text style={styles.summaryValue} maxFontSizeMultiplier={2}>
                {publishedFaqsCount}/{faqs.length}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel} maxFontSizeMultiplier={2}>
                Sections
              </Text>
              <Text style={styles.summaryValue} maxFontSizeMultiplier={2}>
                {sections.length}
              </Text>
            </View>
          </View>

          <View style={styles.segmentTrack} accessibilityRole="tablist">
            {tabs.map((tab) => {
              const selected = activeTab === tab.key
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${tab.label} tab, ${tab.count} items${tab.badge ? `, ${tab.badge}` : ''}`}
                  style={({ pressed }) => [
                    styles.segmentBtn,
                    selected && styles.segmentBtnActive,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setActiveTab(tab.key)}
                >
                  <Text
                    style={[styles.segmentText, selected && styles.segmentTextActive]}
                    maxFontSizeMultiplier={2}
                  >
                    {tab.label} ({tab.count})
                  </Text>
                </Pressable>
              )
            })}
          </View>

          {activeTab === 'blogs' ? (
            <View style={styles.section}>
              <View style={styles.sectionActionRow}>
                <Button
                  size="sm"
                  variant="accent"
                  style={styles.touchBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Create new article"
                  onPress={openCreateBlogModal}
                >
                  <View style={styles.btnIconRow}>
                    <Plus size={15} color={colors.accentForeground} />
                    <Text style={styles.accentBtnText} maxFontSizeMultiplier={2}>
                      New Article
                    </Text>
                  </View>
                </Button>
              </View>

              <View style={styles.filterRow}>
                {blogFilterOptions.map((opt) => {
                  const selected = blogFilter === opt.key
                  return (
                    <Pressable
                      key={opt.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Filter blogs by ${opt.label}, ${opt.count} items`}
                      style={({ pressed }) => [
                        styles.filterChip,
                        selected && styles.filterChipActive,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setBlogFilter(opt.key)}
                    >
                      <Text
                        style={[styles.filterText, selected && styles.filterTextActive]}
                        maxFontSizeMultiplier={2}
                      >
                        {opt.label} ({opt.count})
                      </Text>
                    </Pressable>
                  )
                })}
              </View>

              {blogsQuery.isLoading ? (
                <LoadingState label="Loading blog moderation queue..." />
              ) : blogsQuery.isError ? (
                <EmptyState
                  title="Unable to load blog queue"
                  description={extract_message(
                    blogsQuery.error,
                    'We could not fetch submitted articles. Check your connection and retry.',
                  )}
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Retry loading blog queue"
                      onPress={() => void blogsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : filteredBlogs.length === 0 ? (
                <EmptyState
                  title={
                    blogFilter === 'PENDING_REVIEW'
                      ? 'Moderation queue is clear'
                      : 'No articles match this filter'
                  }
                  description={
                    blogFilter === 'PENDING_REVIEW'
                      ? 'All student and editorial submissions have been reviewed.'
                      : 'Switch filters or create a new article.'
                  }
                  action={
                    blogFilter !== 'ALL' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={styles.touchBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Show all articles"
                        onPress={() => setBlogFilter('ALL')}
                      >
                        View All Articles
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <View style={styles.list}>
                  {filteredBlogs.map((blog) => {
                    const isRejecting = rejectingBlogId === blog.id
                    const isMutatingThis =
                      pendingBlogId === blog.id &&
                      (moderateBlog.isPending || deleteBlog.isPending)
                    return (
                      <Card key={blog.id}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.topRow}>
                            <View style={styles.badgeCluster}>
                              <Badge variant="outline">{blog.authorType}</Badge>
                              <Badge variant="default">{blog.category}</Badge>
                            </View>
                            <StatusBadge status={blog.status} />
                          </View>

                          {blog.coverImage ? (
                            <Image
                              source={{ uri: blog.coverImage }}
                              style={styles.coverThumb}
                              accessibilityLabel={`Cover image for ${blog.title}`}
                            />
                          ) : null}

                          <View style={styles.titleRow}>
                            <FileText
                              size={16}
                              color={colors.mutedForeground}
                              style={styles.leadingIcon}
                            />
                            <Text style={styles.itemTitle} maxFontSizeMultiplier={2}>
                              {blog.title}
                            </Text>
                          </View>

                          <Text style={styles.itemMeta} maxFontSizeMultiplier={2}>
                            By {blog.authorName}
                            {blog.publishedAt
                              ? ` · Published ${formatDate(blog.publishedAt)}`
                              : ''}
                          </Text>

                          {blog.excerpt ? (
                            <Text
                              style={styles.itemDesc}
                              maxFontSizeMultiplier={2}
                              numberOfLines={3}
                            >
                              {blog.excerpt}
                            </Text>
                          ) : null}

                          {blog.status === 'REJECTED' && blog.rejectionReason ? (
                            <View style={styles.noteBox}>
                              <Text style={styles.noteLabel} maxFontSizeMultiplier={2}>
                                Revision Note
                              </Text>
                              <Text style={styles.noteText} maxFontSizeMultiplier={2}>
                                {blog.rejectionReason}
                              </Text>
                            </View>
                          ) : null}

                          {blog.status === 'PENDING_REVIEW' ? (
                            isRejecting ? (
                              <View style={styles.rejectBox}>
                                <Text style={styles.rejectLabel} maxFontSizeMultiplier={2}>
                                  Rejection Reason
                                </Text>
                                <Input
                                  value={rejectionReason}
                                  onChangeText={setRejectionReason}
                                  placeholder="Explain what needs revision..."
                                  accessibilityLabel={`Rejection reason for ${blog.title}`}
                                  style={styles.rejectInput}
                                />
                                <View style={styles.btns}>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    style={[styles.flexBtn, styles.touchBtn]}
                                    disabled={moderateBlog.isPending}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Cancel rejecting ${blog.title}`}
                                    onPress={() => {
                                      setRejectingBlogId(null)
                                      setRejectionReason(DEFAULT_REJECTION_REASON)
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    style={[styles.flexBtn, styles.touchBtn]}
                                    loading={isMutatingThis}
                                    disabled={moderateBlog.isPending}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Confirm reject ${blog.title}`}
                                    onPress={() => void handleConfirmRejectBlog(blog.id)}
                                  >
                                    Confirm Reject
                                  </Button>
                                </View>
                              </View>
                            ) : (
                              <View style={styles.btns}>
                                <Button
                                  size="sm"
                                  variant="accent"
                                  style={[styles.flexBtn, styles.touchBtn]}
                                  loading={isMutatingThis}
                                  disabled={moderateBlog.isPending}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Approve article ${blog.title}`}
                                  onPress={() => void handleApproveBlog(blog.id, blog.title)}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  style={[styles.flexBtn, styles.touchBtn]}
                                  disabled={moderateBlog.isPending}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Reject article ${blog.title}`}
                                  onPress={() => {
                                    setRejectionReason(DEFAULT_REJECTION_REASON)
                                    setRejectingBlogId(blog.id)
                                  }}
                                >
                                  Reject
                                </Button>
                              </View>
                            )
                          ) : null}

                          <View style={styles.cardActionsRow}>
                            <Button
                              size="sm"
                              variant="outline"
                              style={[styles.flexBtn, styles.touchBtn]}
                              accessibilityRole="button"
                              accessibilityLabel={`Edit article ${blog.title}`}
                              onPress={() => openEditBlogModal(blog)}
                            >
                              <View style={styles.btnIconRow}>
                                <Pencil size={14} color={colors.foreground} />
                                <Text style={styles.outlineBtnText} maxFontSizeMultiplier={2}>
                                  Edit
                                </Text>
                              </View>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              style={[styles.flexBtn, styles.touchBtn]}
                              loading={isMutatingThis && deleteBlog.isPending}
                              disabled={deleteBlog.isPending}
                              accessibilityRole="button"
                              accessibilityLabel={`Delete article ${blog.title}`}
                              onPress={() => handleDeleteBlog(blog)}
                            >
                              <View style={styles.btnIconRow}>
                                <Trash2 size={14} color={colors.destructive} />
                                <Text
                                  style={styles.destructiveBtnText}
                                  maxFontSizeMultiplier={2}
                                >
                                  Delete
                                </Text>
                              </View>
                            </Button>
                          </View>
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          ) : null}

          {activeTab === 'events' ? (
            <View style={styles.section}>
              <View style={styles.sectionActionRow}>
                <Button
                  size="sm"
                  variant="accent"
                  style={styles.touchBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Create new event"
                  onPress={openCreateEventModal}
                >
                  <View style={styles.btnIconRow}>
                    <Plus size={15} color={colors.accentForeground} />
                    <Text style={styles.accentBtnText} maxFontSizeMultiplier={2}>
                      New Event
                    </Text>
                  </View>
                </Button>
              </View>

              {eventsQuery.isLoading ? (
                <LoadingState label="Loading events..." />
              ) : eventsQuery.isError ? (
                <EmptyState
                  title="Unable to load events"
                  description={extract_message(
                    eventsQuery.error,
                    'We could not retrieve scheduled events. Check your connection and retry.',
                  )}
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Retry loading events"
                      onPress={() => void eventsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : events.length === 0 ? (
                <EmptyState
                  title="No events configured"
                  description="Admissions fairs and webinars added to the CMS will appear here for publishing."
                />
              ) : (
                <View style={styles.list}>
                  {events.map((evt) => {
                    const isMutatingThis =
                      pendingEventId === evt.id &&
                      (toggleEvent.isPending || deleteEvent.isPending)
                    return (
                      <Card key={evt.id}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.topRow}>
                            <View style={styles.badgeCluster}>
                              <Badge variant={evt.isVirtual ? 'secondary' : 'outline'}>
                                {evt.isVirtual ? 'Virtual' : 'In-Person'}
                              </Badge>
                            </View>
                            <StatusBadge
                              status={evt.isPublished ? 'Active' : 'Inactive'}
                            />
                          </View>

                          {evt.imageUrl ? (
                            <Image
                              source={{ uri: evt.imageUrl }}
                              style={styles.coverThumb}
                              accessibilityLabel={`Banner image for ${evt.title}`}
                            />
                          ) : null}

                          <View style={styles.titleRow}>
                            <Calendar
                              size={16}
                              color={colors.mutedForeground}
                              style={styles.leadingIcon}
                            />
                            <Text style={styles.itemTitle} maxFontSizeMultiplier={2}>
                              {evt.title}
                            </Text>
                          </View>

                          <Text style={styles.itemMeta} maxFontSizeMultiplier={2}>
                            {formatDateTime(evt.eventDate)} · {evt.locationOrLink}
                          </Text>

                          {evt.description ? (
                            <Text
                              style={styles.itemDesc}
                              maxFontSizeMultiplier={2}
                              numberOfLines={2}
                            >
                              {evt.description}
                            </Text>
                          ) : null}

                          <Button
                            size="sm"
                            variant={evt.isPublished ? 'outline' : 'primary'}
                            style={styles.touchBtn}
                            fullWidth
                            loading={isMutatingThis && toggleEvent.isPending}
                            disabled={toggleEvent.isPending}
                            accessibilityRole="button"
                            accessibilityLabel={`${evt.isPublished ? 'Unpublish' : 'Publish'} event ${evt.title}`}
                            onPress={() => void handleToggleEvent(evt)}
                          >
                            {evt.isPublished ? 'Unpublish' : 'Publish'}
                          </Button>

                          <View style={styles.cardActionsRow}>
                            <Button
                              size="sm"
                              variant="outline"
                              style={[styles.flexBtn, styles.touchBtn]}
                              accessibilityRole="button"
                              accessibilityLabel={`Edit event ${evt.title}`}
                              onPress={() => openEditEventModal(evt)}
                            >
                              <View style={styles.btnIconRow}>
                                <Pencil size={14} color={colors.foreground} />
                                <Text style={styles.outlineBtnText} maxFontSizeMultiplier={2}>
                                  Edit
                                </Text>
                              </View>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              style={[styles.flexBtn, styles.touchBtn]}
                              loading={isMutatingThis && deleteEvent.isPending}
                              disabled={deleteEvent.isPending}
                              accessibilityRole="button"
                              accessibilityLabel={`Delete event ${evt.title}`}
                              onPress={() => handleDeleteEvent(evt)}
                            >
                              <View style={styles.btnIconRow}>
                                <Trash2 size={14} color={colors.destructive} />
                                <Text
                                  style={styles.destructiveBtnText}
                                  maxFontSizeMultiplier={2}
                                >
                                  Delete
                                </Text>
                              </View>
                            </Button>
                          </View>
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          ) : null}

          {activeTab === 'faqs' ? (
            <View style={styles.section}>
              <View style={styles.sectionActionRow}>
                <Button
                  size="sm"
                  variant="accent"
                  style={styles.touchBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Create new FAQ"
                  onPress={openCreateFaqModal}
                >
                  <View style={styles.btnIconRow}>
                    <Plus size={15} color={colors.accentForeground} />
                    <Text style={styles.accentBtnText} maxFontSizeMultiplier={2}>
                      New FAQ
                    </Text>
                  </View>
                </Button>
              </View>

              {faqsQuery.isLoading ? (
                <LoadingState label="Loading FAQs..." />
              ) : faqsQuery.isError ? (
                <EmptyState
                  title="Unable to load FAQs"
                  description={extract_message(
                    faqsQuery.error,
                    'We could not retrieve knowledge base FAQs. Check your connection and retry.',
                  )}
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Retry loading FAQs"
                      onPress={() => void faqsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : faqs.length === 0 ? (
                <EmptyState
                  title="No FAQs configured"
                  description="Frequently asked questions will appear here once created."
                />
              ) : (
                <View style={styles.list}>
                  {faqs.map((faq, index) => {
                    const isMutatingThis =
                      pendingFaqId === faq.id &&
                      (toggleFaq.isPending ||
                        reorderFaqs.isPending ||
                        deleteFaq.isPending)
                    return (
                      <Card key={faq.id}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.topRow}>
                            <View style={styles.badgeCluster}>
                              <Badge variant="outline">#{index + 1}</Badge>
                              <Badge variant="outline">{faq.category}</Badge>
                            </View>
                            <StatusBadge
                              status={faq.isPublished ? 'Active' : 'Inactive'}
                            />
                          </View>

                          <View style={styles.titleRow}>
                            <HelpCircle
                              size={16}
                              color={colors.mutedForeground}
                              style={styles.leadingIcon}
                            />
                            <Text style={styles.itemTitle} maxFontSizeMultiplier={2}>
                              {faq.question}
                            </Text>
                          </View>

                          <Text
                            style={styles.itemDesc}
                            maxFontSizeMultiplier={2}
                            numberOfLines={3}
                          >
                            {faq.answer}
                          </Text>

                          <View style={styles.reorderRow}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Move FAQ ${faq.question} up`}
                              disabled={index === 0 || reorderFaqs.isPending}
                              style={({ pressed }) => [
                                styles.iconActionBtn,
                                (index === 0 || reorderFaqs.isPending) &&
                                  styles.iconActionDisabled,
                                pressed && styles.pressed,
                              ]}
                              onPress={() => void handleMoveFaq(index, -1)}
                            >
                              <ArrowUp size={16} color={colors.foreground} />
                              <Text style={styles.iconActionText} maxFontSizeMultiplier={2}>
                                Up
                              </Text>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Move FAQ ${faq.question} down`}
                              disabled={index === faqs.length - 1 || reorderFaqs.isPending}
                              style={({ pressed }) => [
                                styles.iconActionBtn,
                                (index === faqs.length - 1 || reorderFaqs.isPending) &&
                                  styles.iconActionDisabled,
                                pressed && styles.pressed,
                              ]}
                              onPress={() => void handleMoveFaq(index, 1)}
                            >
                              <ArrowDown size={16} color={colors.foreground} />
                              <Text style={styles.iconActionText} maxFontSizeMultiplier={2}>
                                Down
                              </Text>
                            </Pressable>
                          </View>

                          <Button
                            size="sm"
                            variant={faq.isPublished ? 'outline' : 'primary'}
                            style={styles.touchBtn}
                            fullWidth
                            loading={isMutatingThis && toggleFaq.isPending}
                            disabled={toggleFaq.isPending}
                            accessibilityRole="button"
                            accessibilityLabel={`${faq.isPublished ? 'Hide' : 'Publish'} FAQ ${faq.question}`}
                            onPress={() => void handleToggleFaq(faq)}
                          >
                            {faq.isPublished ? 'Hide FAQ' : 'Publish FAQ'}
                          </Button>

                          <View style={styles.cardActionsRow}>
                            <Button
                              size="sm"
                              variant="outline"
                              style={[styles.flexBtn, styles.touchBtn]}
                              accessibilityRole="button"
                              accessibilityLabel={`Edit FAQ ${faq.question}`}
                              onPress={() => openEditFaqModal(faq)}
                            >
                              <View style={styles.btnIconRow}>
                                <Pencil size={14} color={colors.foreground} />
                                <Text style={styles.outlineBtnText} maxFontSizeMultiplier={2}>
                                  Edit
                                </Text>
                              </View>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              style={[styles.flexBtn, styles.touchBtn]}
                              loading={isMutatingThis && deleteFaq.isPending}
                              disabled={deleteFaq.isPending}
                              accessibilityRole="button"
                              accessibilityLabel={`Delete FAQ ${faq.question}`}
                              onPress={() => handleDeleteFaq(faq)}
                            >
                              <View style={styles.btnIconRow}>
                                <Trash2 size={14} color={colors.destructive} />
                                <Text
                                  style={styles.destructiveBtnText}
                                  maxFontSizeMultiplier={2}
                                >
                                  Delete
                                </Text>
                              </View>
                            </Button>
                          </View>
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          ) : null}

          {activeTab === 'sections' ? (
            <View style={styles.section}>
              <View style={styles.sectionActionRow}>
                <Button
                  size="sm"
                  variant="accent"
                  style={styles.touchBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Create or upsert CMS section"
                  onPress={openUpsertSectionModal}
                >
                  <View style={styles.btnIconRow}>
                    <Plus size={15} color={colors.accentForeground} />
                    <Text style={styles.accentBtnText} maxFontSizeMultiplier={2}>
                      Upsert Section
                    </Text>
                  </View>
                </Button>
              </View>

              {sectionsQuery.isLoading ? (
                <LoadingState label="Loading CMS sections..." />
              ) : sectionsQuery.isError ? (
                <EmptyState
                  title="Unable to load CMS sections"
                  description={extract_message(
                    sectionsQuery.error,
                    'We could not fetch CMS sections. Check your connection and retry.',
                  )}
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      style={styles.touchBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Retry loading CMS sections"
                      onPress={() => void sectionsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : sections.length === 0 ? (
                <EmptyState
                  title="No CMS sections found"
                  description="Create or upsert a section such as home_hero, about_us, or contact_info."
                />
              ) : (
                <View style={styles.list}>
                  {sections.map((sec) => {
                    const entries = Object.entries(sec.content)
                    return (
                      <Card key={sec.sectionKey}>
                        <CardContent style={styles.cardBody}>
                          <View style={styles.topRow}>
                            <Badge variant="outline">{sec.sectionKey}</Badge>
                            <Text style={styles.itemMeta} maxFontSizeMultiplier={2}>
                              Updated {formatDate(sec.updatedAt)}
                            </Text>
                          </View>

                          <View style={styles.titleRow}>
                            <Layers
                              size={16}
                              color={colors.mutedForeground}
                              style={styles.leadingIcon}
                            />
                            <Text style={styles.itemTitle} maxFontSizeMultiplier={2}>
                              {sec.title}
                            </Text>
                          </View>

                          <Text style={styles.itemMeta} maxFontSizeMultiplier={2}>
                            Updated by {sec.updatedBy}
                          </Text>

                          <View style={styles.kvPreviewBox}>
                            {entries.slice(0, 4).map(([k, v]) => (
                              <Text
                                key={k}
                                style={styles.kvPreviewText}
                                maxFontSizeMultiplier={2}
                                numberOfLines={2}
                              >
                                <Text style={styles.kvPreviewKey}>{k}: </Text>
                                {v || '—'}
                              </Text>
                            ))}
                            {entries.length > 4 ? (
                              <Text style={styles.itemMeta} maxFontSizeMultiplier={2}>
                                +{entries.length - 4} more fields
                              </Text>
                            ) : null}
                          </View>

                          <Button
                            size="sm"
                            variant="outline"
                            style={styles.touchBtn}
                            fullWidth
                            accessibilityRole="button"
                            accessibilityLabel={`Edit CMS section ${sec.title}`}
                            onPress={() => openEditSectionModal(sec)}
                          >
                            <View style={styles.btnIconRow}>
                              <Pencil size={14} color={colors.foreground} />
                              <Text style={styles.outlineBtnText} maxFontSizeMultiplier={2}>
                                Edit Content
                              </Text>
                            </View>
                          </Button>
                        </CardContent>
                      </Card>
                    )
                  })}
                </View>
              )}
            </View>
          ) : null}
        </ScrollView>

        {/* Blog Create / Edit Modal */}
        <Modal
          visible={blogModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setBlogModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, 20) },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} maxFontSizeMultiplier={2}>
                  {editingBlog ? 'Edit Article' : 'New Article'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close article form"
                  style={styles.closeBtn}
                  onPress={() => setBlogModalOpen(false)}
                >
                  <X size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={styles.modalBody}
                keyboardShouldPersistTaps="handled"
              >
                <FormField label="Title" required>
                  <Input
                    value={blogTitle}
                    onChangeText={setBlogTitle}
                    placeholder="Article headline"
                    accessibilityLabel="Article title"
                    style={styles.touchInput}
                  />
                </FormField>

                <FormField label="Category" required>
                  <Input
                    value={blogCategory}
                    onChangeText={setBlogCategory}
                    placeholder="e.g. Admissions, Visas, Scholarships"
                    accessibilityLabel="Article category"
                    style={styles.touchInput}
                  />
                </FormField>

                <FormField label="Status">
                  <SelectModal
                    value={blogStatus}
                    options={BLOG_STATUS_OPTIONS}
                    title="Article Status"
                    onValueChange={(val) => setBlogStatus(val as BlogStatus)}
                  />
                </FormField>

                <FormField label="Cover Image URL">
                  <View style={styles.uploadRow}>
                    <Input
                      value={blogCoverImage}
                      onChangeText={setBlogCoverImage}
                      placeholder="https://..."
                      accessibilityLabel="Cover image URL"
                      style={[styles.touchInput, styles.flexInput]}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      style={styles.touchBtn}
                      loading={blogUploadProgress !== null}
                      disabled={blogUploadProgress !== null}
                      accessibilityRole="button"
                      accessibilityLabel="Upload blog cover image"
                      onPress={() => void handleUploadBlogCover()}
                    >
                      <View style={styles.btnIconRow}>
                        <Upload size={14} color={colors.foreground} />
                        <Text style={styles.outlineBtnText} maxFontSizeMultiplier={2}>
                          {blogUploadProgress !== null
                            ? `${blogUploadProgress}%`
                            : 'Upload'}
                        </Text>
                      </View>
                    </Button>
                  </View>
                </FormField>

                <FormField label="Gallery Image URLs (optional, one per line)">
                  <TextArea
                    value={blogGalleryImages}
                    onChangeText={setBlogGalleryImages}
                    placeholder="https://..."
                    accessibilityLabel="Gallery image URLs"
                  />
                </FormField>

                <FormField label="Excerpt">
                  <TextArea
                    value={blogExcerpt}
                    onChangeText={setBlogExcerpt}
                    placeholder="Short summary for blog cards..."
                    accessibilityLabel="Article excerpt"
                  />
                </FormField>

                <FormField label="Content" required>
                  <TextArea
                    value={blogContent}
                    onChangeText={setBlogContent}
                    placeholder="Full article body..."
                    accessibilityLabel="Article content"
                    style={styles.tallTextarea}
                  />
                </FormField>

                <Button
                  variant="accent"
                  style={styles.touchBtn}
                  loading={saveBlog.isPending || updateBlog.isPending}
                  disabled={saveBlog.isPending || updateBlog.isPending}
                  accessibilityRole="button"
                  accessibilityLabel={editingBlog ? 'Save article changes' : 'Create article'}
                  onPress={() => void handleSaveBlogForm()}
                >
                  {editingBlog ? 'Save Changes' : 'Create Article'}
                </Button>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Event Create / Edit Modal */}
        <Modal
          visible={eventModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setEventModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, 20) },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} maxFontSizeMultiplier={2}>
                  {editingEvent ? 'Edit Event' : 'New Event'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close event form"
                  style={styles.closeBtn}
                  onPress={() => setEventModalOpen(false)}
                >
                  <X size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={styles.modalBody}
                keyboardShouldPersistTaps="handled"
              >
                <FormField label="Title" required>
                  <Input
                    value={eventTitle}
                    onChangeText={setEventTitle}
                    placeholder="Event title"
                    accessibilityLabel="Event title"
                    style={styles.touchInput}
                  />
                </FormField>

                <FormField label="Date & Time (ISO 8601)" required>
                  <Input
                    value={eventDate}
                    onChangeText={setEventDate}
                    placeholder="2026-12-20T14:00:00Z"
                    accessibilityLabel="Event date and time"
                    style={styles.touchInput}
                  />
                </FormField>

                <FormField label="Location or Meeting Link" required>
                  <Input
                    value={eventLocationOrLink}
                    onChangeText={setEventLocationOrLink}
                    placeholder="Zoom link or venue address"
                    accessibilityLabel="Event location or link"
                    style={styles.touchInput}
                  />
                </FormField>

                <FormField label="Banner Image URL">
                  <View style={styles.uploadRow}>
                    <Input
                      value={eventImageUrl}
                      onChangeText={setEventImageUrl}
                      placeholder="https://..."
                      accessibilityLabel="Event image URL"
                      style={[styles.touchInput, styles.flexInput]}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      style={styles.touchBtn}
                      loading={eventUploadProgress !== null}
                      disabled={eventUploadProgress !== null}
                      accessibilityRole="button"
                      accessibilityLabel="Upload event banner image"
                      onPress={() => void handleUploadEventImage()}
                    >
                      <View style={styles.btnIconRow}>
                        <Upload size={14} color={colors.foreground} />
                        <Text style={styles.outlineBtnText} maxFontSizeMultiplier={2}>
                          {eventUploadProgress !== null
                            ? `${eventUploadProgress}%`
                            : 'Upload'}
                        </Text>
                      </View>
                    </Button>
                  </View>
                </FormField>

                <FormField label="Description" required>
                  <TextArea
                    value={eventDescription}
                    onChangeText={setEventDescription}
                    placeholder="Event agenda and details..."
                    accessibilityLabel="Event description"
                  />
                </FormField>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel} maxFontSizeMultiplier={2}>
                    Virtual Event
                  </Text>
                  <Switch
                    value={eventIsVirtual}
                    onValueChange={setEventIsVirtual}
                    accessibilityLabel="Toggle virtual event"
                    trackColor={{ false: colors.input, true: colors.accent }}
                  />
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel} maxFontSizeMultiplier={2}>
                    Published on Public Site
                  </Text>
                  <Switch
                    value={eventIsPublished}
                    onValueChange={setEventIsPublished}
                    accessibilityLabel="Toggle event published status"
                    trackColor={{ false: colors.input, true: colors.accent }}
                  />
                </View>

                <Button
                  variant="accent"
                  style={styles.touchBtn}
                  loading={createEvent.isPending || updateEvent.isPending}
                  disabled={createEvent.isPending || updateEvent.isPending}
                  accessibilityRole="button"
                  accessibilityLabel={editingEvent ? 'Save event changes' : 'Create event'}
                  onPress={() => void handleSaveEventForm()}
                >
                  {editingEvent ? 'Save Changes' : 'Create Event'}
                </Button>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* FAQ Create / Edit Modal */}
        <Modal
          visible={faqModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setFaqModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, 20) },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} maxFontSizeMultiplier={2}>
                  {editingFaq ? 'Edit FAQ' : 'New FAQ'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close FAQ form"
                  style={styles.closeBtn}
                  onPress={() => setFaqModalOpen(false)}
                >
                  <X size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={styles.modalBody}
                keyboardShouldPersistTaps="handled"
              >
                <FormField label="Category" required>
                  <SelectModal
                    value={faqCategory}
                    options={FAQ_CATEGORY_OPTIONS}
                    title="FAQ Category"
                    onValueChange={(val) =>
                      setFaqCategory(val as FaqItem['category'])
                    }
                  />
                </FormField>

                <FormField label="Question" required>
                  <Input
                    value={faqQuestion}
                    onChangeText={setFaqQuestion}
                    placeholder="Frequently asked question"
                    accessibilityLabel="FAQ question"
                    style={styles.touchInput}
                  />
                </FormField>

                <FormField label="Answer" required>
                  <TextArea
                    value={faqAnswer}
                    onChangeText={setFaqAnswer}
                    placeholder="Clear answer for prospective students..."
                    accessibilityLabel="FAQ answer"
                    style={styles.tallTextarea}
                  />
                </FormField>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel} maxFontSizeMultiplier={2}>
                    Published on Public Site
                  </Text>
                  <Switch
                    value={faqIsPublished}
                    onValueChange={setFaqIsPublished}
                    accessibilityLabel="Toggle FAQ published status"
                    trackColor={{ false: colors.input, true: colors.accent }}
                  />
                </View>

                <Button
                  variant="accent"
                  style={styles.touchBtn}
                  loading={createFaq.isPending || updateFaq.isPending}
                  disabled={createFaq.isPending || updateFaq.isPending}
                  accessibilityRole="button"
                  accessibilityLabel={editingFaq ? 'Save FAQ changes' : 'Create FAQ'}
                  onPress={() => void handleSaveFaqForm()}
                >
                  {editingFaq ? 'Save Changes' : 'Create FAQ'}
                </Button>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* CMS Section Edit / Upsert Modal */}
        <Modal
          visible={sectionModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setSectionModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, 20) },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} maxFontSizeMultiplier={2}>
                  {editingSection
                    ? `Edit ${editingSection.title}`
                    : 'Upsert CMS Section'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close CMS section editor"
                  style={styles.closeBtn}
                  onPress={() => setSectionModalOpen(false)}
                >
                  <X size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={styles.modalBody}
                keyboardShouldPersistTaps="handled"
              >
                {!editingSection ? (
                  <>
                    <FormField label="Preset Section Key">
                      <SelectModal
                        value={sectionKeyInput}
                        options={SECTION_KEY_SUGGESTIONS}
                        title="Choose Section Key"
                        onValueChange={setSectionKeyInput}
                      />
                    </FormField>
                    <FormField label="Section Key" required>
                      <Input
                        value={sectionKeyInput}
                        onChangeText={setSectionKeyInput}
                        placeholder="e.g. home_hero, about_us"
                        accessibilityLabel="CMS section key"
                        style={styles.touchInput}
                      />
                    </FormField>
                  </>
                ) : (
                  <View style={styles.badgeCluster}>
                    <Badge variant="outline">{editingSection.sectionKey}</Badge>
                  </View>
                )}

                {sectionFields.map((field, idx) => (
                  <FormField key={field.key} label={field.key}>
                    <TextArea
                      value={field.value}
                      onChangeText={(text) =>
                        setSectionFields((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, value: text } : item,
                          ),
                        )
                      }
                      placeholder={`Value for ${field.key}`}
                      accessibilityLabel={`Content for ${field.key}`}
                    />
                  </FormField>
                ))}

                <View style={styles.addFieldBox}>
                  <Text style={styles.rejectLabel} maxFontSizeMultiplier={2}>
                    Add Content Field
                  </Text>
                  <Input
                    value={newFieldKey}
                    onChangeText={setNewFieldKey}
                    placeholder="Field key (e.g. ctaLabel)"
                    accessibilityLabel="New section field key"
                    style={styles.touchInput}
                  />
                  <Input
                    value={newFieldValue}
                    onChangeText={setNewFieldValue}
                    placeholder="Field value"
                    accessibilityLabel="New section field value"
                    style={styles.touchInput}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    style={styles.touchBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Add field to CMS section"
                    onPress={handleAddSectionField}
                  >
                    Add Field
                  </Button>
                </View>

                <Button
                  variant="accent"
                  style={styles.touchBtn}
                  loading={updateSection.isPending || upsertSection.isPending}
                  disabled={updateSection.isPending || upsertSection.isPending}
                  accessibilityRole="button"
                  accessibilityLabel="Save CMS section content"
                  onPress={() => void handleSaveSectionForm()}
                >
                  Save Section
                </Button>
              </ScrollView>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </RoleGuard>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingTop: 12, paddingBottom: 36, gap: 16 },
  summaryStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  summaryItem: {
    flex: 1,
    minWidth: 72,
    gap: 2,
  },
  summaryDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: colors.border,
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.foreground,
  },
  summaryAlertValue: {
    color: colors.warning,
  },
  segmentTrack: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minWidth: 76,
    minHeight: MIN_TAP,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  segmentTextActive: {
    color: colors.foreground,
    fontWeight: '700',
  },
  section: {
    gap: 12,
  },
  sectionActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    minHeight: MIN_TAP,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  filterTextActive: {
    color: colors.primaryForeground,
    fontWeight: '700',
  },
  list: {
    gap: 12,
  },
  cardBody: {
    paddingTop: 16,
    paddingBottom: 16,
    gap: 10,
  },
  coverThumb: {
    width: '100%',
    height: 140,
    borderRadius: radii.md,
    backgroundColor: colors.muted,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgeCluster: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  leadingIcon: {
    marginTop: 3,
  },
  itemTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '700',
    lineHeight: 21,
    color: colors.foreground,
  },
  itemMeta: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  itemDesc: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.mutedForeground,
  },
  noteBox: {
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 10,
    gap: 2,
  },
  noteLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  noteText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  rejectBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    gap: 10,
    marginTop: 2,
  },
  rejectLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.foreground,
  },
  rejectInput: {
    minHeight: MIN_TAP,
  },
  btns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 2,
  },
  cardActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  reorderRow: {
    flexDirection: 'row',
    gap: 10,
  },
  iconActionBtn: {
    flex: 1,
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.muted,
    paddingHorizontal: 12,
  },
  iconActionDisabled: {
    opacity: 0.4,
  },
  iconActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  kvPreviewBox: {
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 10,
    gap: 4,
  },
  kvPreviewText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  kvPreviewKey: {
    fontWeight: '700',
    color: colors.foreground,
  },
  flexBtn: {
    flex: 1,
    minWidth: 110,
  },
  touchBtn: {
    minHeight: MIN_TAP,
  },
  touchInput: {
    minHeight: MIN_TAP,
  },
  tallTextarea: {
    minHeight: 120,
  },
  btnIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  accentBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.accentForeground,
  },
  outlineBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.foreground,
  },
  destructiveBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.destructive,
  },
  pressed: {
    opacity: 0.85,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 20, 25, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.foreground,
  },
  closeBtn: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: 20,
    gap: 14,
  },
  uploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flexInput: {
    flex: 1,
  },
  switchRow: {
    minHeight: MIN_TAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
  },
  addFieldBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    gap: 10,
  },
})
