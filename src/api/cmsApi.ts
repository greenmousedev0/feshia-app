import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient, delay, USE_MOCK_DB } from './client'
import { db } from './mockDb'
import {
  fromApiCmsKey,
  normalizeCmsSection,
  publicKeys,
  toApiCmsKey,
} from './publicApi'
import type {
  BlogPost,
  BlogStatus,
  CmsSection,
  EventItem,
  FaqItem,
} from './types'

type JsonRecord = Record<string, unknown>

function asRecord(value: unknown): JsonRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonRecord)
    : {}
}

function nonEmpty(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value
  if (value === null || value === undefined) return fallback
  return String(value)
}

function cleanImageList(images?: string[]): string[] | undefined {
  if (!images) return undefined
  const cleaned = images.map((url) => url.trim()).filter((url) => url.length > 0)
  return cleaned
}

function normalizeBlogPost(rawInput: unknown): BlogPost {
  const raw = asRecord(rawInput)
  const author = asRecord(raw.author)
  const title = nonEmpty(raw.title) ?? 'Untitled Article'
  const slug =
    nonEmpty(raw.slug) ??
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  const images = Array.isArray(raw.images)
    ? raw.images.map((u) => asString(u).trim()).filter((u) => u.length > 0)
    : undefined

  return {
    id: asString(raw.id, `blog-${Date.now()}`),
    title,
    slug,
    content: asString(raw.content),
    excerpt: asString(raw.excerpt),
    coverImage: nonEmpty(raw.coverImage) ?? '',
    images: images && images.length > 0 ? images : undefined,
    authorId: asString(raw.authorId) || asString(author.id),
    authorName:
      nonEmpty(raw.authorName) ?? nonEmpty(author.name) ?? 'FESHIA Editorial',
    authorType:
      raw.authorType === 'STUDENT' || author.role === 'REGISTERED_STUDENT'
        ? 'STUDENT'
        : 'ADMIN',
    category: nonEmpty(raw.category) ?? 'General',
    status: (nonEmpty(raw.status) ?? 'DRAFT') as BlogStatus,
    rejectionReason: nonEmpty(raw.rejectionReason) ?? null,
    publishedAt: nonEmpty(raw.publishedAt) ?? null,
  }
}

function normalizeEventItem(rawInput: unknown): EventItem {
  const raw = asRecord(rawInput)
  const images = Array.isArray(raw.images)
    ? raw.images.map((u) => asString(u).trim()).filter((u) => u.length > 0)
    : undefined

  return {
    id: asString(raw.id, `evt-${Date.now()}`),
    title: nonEmpty(raw.title) ?? 'Untitled Event',
    description: asString(raw.description),
    imageUrl: nonEmpty(raw.imageUrl) ?? '',
    images: images && images.length > 0 ? images : undefined,
    eventDate: nonEmpty(raw.eventDate) ?? new Date().toISOString(),
    locationOrLink: nonEmpty(raw.locationOrLink) ?? '',
    isVirtual: Boolean(raw.isVirtual),
    isPublished: raw.isPublished !== undefined ? Boolean(raw.isPublished) : false,
  }
}

function normalizeFaqItem(rawInput: unknown, index = 0): FaqItem {
  const raw = asRecord(rawInput)
  const rawOrder = Number(raw.sortOrder)
  const sortOrder =
    Number.isFinite(rawOrder) && rawOrder > 0 ? rawOrder : index + 1

  return {
    id: asString(raw.id, `faq-${Date.now()}`),
    question: asString(raw.question),
    answer: asString(raw.answer),
    category: (nonEmpty(raw.category) ?? 'Admissions') as FaqItem['category'],
    sortOrder,
    isPublished: raw.isPublished !== undefined ? Boolean(raw.isPublished) : true,
  }
}

function normalizeAdminCmsSection(
  rawInput: unknown,
  fallbackKey?: string,
): CmsSection {
  const normalized = normalizeCmsSection(rawInput, fallbackKey)
  return {
    ...normalized,
    updatedAt: normalized.updatedAt || new Date().toISOString(),
  }
}

function normalizeAdminCmsList(rawInput: unknown): CmsSection[] {
  if (Array.isArray(rawInput)) {
    return rawInput.map((item) => normalizeAdminCmsSection(item))
  }
  const record = asRecord(rawInput)
  if (Array.isArray(record.sections)) {
    return record.sections.map((item) => normalizeAdminCmsSection(item))
  }
  return Object.entries(record).map(([key, value]) =>
    normalizeAdminCmsSection(value, key),
  )
}

export const cmsKeys = {
  all: ['cms'] as const,
  blogs: ['cms', 'blogs'] as const,
  events: ['cms', 'events'] as const,
  faqs: ['cms', 'faqs'] as const,
  sections: ['cms', 'sections'] as const,
  section: (key: string) => ['cms', 'sections', key] as const,
}

// ---------------------------------------------------------------------------
// Blogs
// ---------------------------------------------------------------------------

export interface SaveCmsBlogPayload {
  title: string
  category: string
  excerpt: string
  content: string
  status: BlogPost['status']
  coverImage?: string
  images?: string[]
  authorId?: string
  authorName?: string
}

export interface UpdateCmsBlogPayload {
  blogId: string
  title?: string
  category?: string
  excerpt?: string
  content?: string
  status?: BlogPost['status']
  coverImage?: string
  images?: string[]
}

export function useCmsBlogs() {
  return useQuery({
    queryKey: cmsKeys.blogs,
    queryFn: async (): Promise<BlogPost[]> => {
      if (USE_MOCK_DB) {
        await delay()
        return db.blogs.map(normalizeBlogPost)
      }
      const raw = await apiClient.get<unknown>('/cms/blogs')
      const list = Array.isArray(raw) ? raw : []
      return list.map(normalizeBlogPost)
    },
  })
}

export function useSaveCmsBlog() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: SaveCmsBlogPayload): Promise<BlogPost> => {
      const trimmedCover = nonEmpty(payload.coverImage)
      const cleanedImages = cleanImageList(payload.images)

      if (USE_MOCK_DB) {
        await delay(220)
        const post: BlogPost = {
          id: `blog-${Date.now()}`,
          title: payload.title.trim(),
          slug: payload.title
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, ''),
          excerpt: payload.excerpt.trim(),
          content: payload.content.trim(),
          coverImage:
            trimmedCover ??
            'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1000&q=80',
          images: cleanedImages && cleanedImages.length > 0 ? cleanedImages : undefined,
          authorId: payload.authorId ?? 'usr-art-1',
          authorName: payload.authorName ?? 'Article Admin',
          authorType: 'ADMIN',
          category: payload.category.trim(),
          status: payload.status,
          publishedAt:
            payload.status === 'APPROVED' ? new Date().toISOString() : null,
        }
        db.blogs.unshift(post)
        return post
      }

      const body: Record<string, unknown> = {
        title: payload.title.trim(),
        content: payload.content.trim(),
        excerpt: payload.excerpt.trim(),
        category: payload.category.trim(),
        status: payload.status,
      }
      if (trimmedCover) {
        body.coverImage = trimmedCover
      }
      if (cleanedImages !== undefined) {
        body.images = cleanedImages
      }

      const raw = await apiClient.post<unknown>('/cms/blogs', body)
      return normalizeBlogPost(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.blogs })
      queryClient.invalidateQueries({ queryKey: ['public', 'blogs'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'blog'] })
    },
  })
}

export const useCreateCmsBlog = useSaveCmsBlog

export function useUpdateCmsBlog() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      blogId,
      ...payload
    }: UpdateCmsBlogPayload): Promise<BlogPost> => {
      const trimmedCover =
        payload.coverImage !== undefined ? nonEmpty(payload.coverImage) : undefined
      const cleanedImages =
        payload.images !== undefined ? cleanImageList(payload.images) : undefined

      if (USE_MOCK_DB) {
        await delay(200)
        const blog = db.blogs.find((b) => b.id === blogId)
        if (!blog) throw new Error('Blog not found')
        if (payload.title !== undefined) {
          blog.title = payload.title.trim()
          blog.slug = blog.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '')
        }
        if (payload.category !== undefined) blog.category = payload.category.trim()
        if (payload.excerpt !== undefined) blog.excerpt = payload.excerpt.trim()
        if (payload.content !== undefined) blog.content = payload.content.trim()
        if (payload.status !== undefined) {
          blog.status = payload.status
          blog.publishedAt =
            payload.status === 'APPROVED'
              ? (blog.publishedAt ?? new Date().toISOString())
              : null
        }
        if (trimmedCover) blog.coverImage = trimmedCover
        if (cleanedImages !== undefined) {
          blog.images = cleanedImages.length > 0 ? cleanedImages : undefined
        }
        return normalizeBlogPost(blog)
      }

      const body: Record<string, unknown> = {}
      if (payload.title !== undefined) body.title = payload.title.trim()
      if (payload.content !== undefined) body.content = payload.content.trim()
      if (payload.excerpt !== undefined) body.excerpt = payload.excerpt.trim()
      if (payload.category !== undefined) body.category = payload.category.trim()
      if (payload.status !== undefined) body.status = payload.status
      if (trimmedCover) body.coverImage = trimmedCover
      if (cleanedImages !== undefined) body.images = cleanedImages

      const raw = await apiClient.patch<unknown>(
        `/cms/blogs/${encodeURIComponent(blogId)}`,
        body,
      )
      return normalizeBlogPost(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.blogs })
      queryClient.invalidateQueries({ queryKey: ['public', 'blogs'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'blog'] })
    },
  })
}

export function useModerateBlog() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      blogId,
      decision,
      rejectionReason,
    }: {
      blogId: string
      decision: 'APPROVED' | 'REJECTED'
      rejectionReason?: string
    }): Promise<BlogPost> => {
      if (USE_MOCK_DB) {
        await delay(200)
        const blog = db.blogs.find((b) => b.id === blogId)
        if (!blog) throw new Error('Blog not found')
        blog.status = decision
        blog.rejectionReason =
          decision === 'REJECTED' ? (rejectionReason ?? 'Needs revision') : null
        blog.publishedAt =
          decision === 'APPROVED' ? new Date().toISOString() : null
        return normalizeBlogPost(blog)
      }

      const raw = await apiClient.patch<unknown>(
        `/cms/blogs/${encodeURIComponent(blogId)}/moderate`,
        {
          decision,
          rejectionReason,
        },
      )
      return normalizeBlogPost(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.blogs })
      queryClient.invalidateQueries({ queryKey: ['public', 'blogs'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'blog'] })
    },
  })
}

export function useDeleteCmsBlog() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (blogId: string): Promise<void> => {
      if (USE_MOCK_DB) {
        await delay(160)
        const idx = db.blogs.findIndex((b) => b.id === blogId)
        if (idx === -1) throw new Error('Blog not found')
        db.blogs.splice(idx, 1)
        return
      }
      await apiClient.delete<unknown>(`/cms/blogs/${encodeURIComponent(blogId)}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.blogs })
      queryClient.invalidateQueries({ queryKey: ['public', 'blogs'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'blog'] })
    },
  })
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export interface CreateCmsEventPayload {
  title: string
  description: string
  eventDate: string
  locationOrLink: string
  isVirtual: boolean
  isPublished: boolean
  imageUrl?: string
  images?: string[]
}

export interface UpdateCmsEventPayload {
  eventId: string
  title?: string
  description?: string
  eventDate?: string
  locationOrLink?: string
  isVirtual?: boolean
  isPublished?: boolean
  imageUrl?: string
  images?: string[]
}

export function useCmsEvents() {
  return useQuery({
    queryKey: cmsKeys.events,
    queryFn: async (): Promise<EventItem[]> => {
      if (USE_MOCK_DB) {
        await delay()
        return db.events.map(normalizeEventItem)
      }
      const raw = await apiClient.get<unknown>('/cms/events')
      const list = Array.isArray(raw) ? raw : []
      return list.map(normalizeEventItem)
    },
  })
}

export function useCreateCmsEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateCmsEventPayload): Promise<EventItem> => {
      const trimmedImage = nonEmpty(payload.imageUrl)
      const cleanedImages = cleanImageList(payload.images)

      if (USE_MOCK_DB) {
        await delay(200)
        const evt: EventItem = {
          id: `evt-${Date.now()}`,
          title: payload.title.trim(),
          description: payload.description.trim(),
          imageUrl:
            trimmedImage ??
            'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80',
          images: cleanedImages && cleanedImages.length > 0 ? cleanedImages : undefined,
          eventDate: payload.eventDate,
          locationOrLink: payload.locationOrLink.trim(),
          isVirtual: payload.isVirtual,
          isPublished: payload.isPublished,
        }
        db.events.unshift(evt)
        return evt
      }

      const body: Record<string, unknown> = {
        title: payload.title.trim(),
        description: payload.description.trim(),
        eventDate: payload.eventDate,
        locationOrLink: payload.locationOrLink.trim(),
        isVirtual: payload.isVirtual,
        isPublished: payload.isPublished,
      }
      if (trimmedImage) {
        body.imageUrl = trimmedImage
      }
      if (cleanedImages !== undefined) {
        body.images = cleanedImages
      }

      const raw = await apiClient.post<unknown>('/cms/events', body)
      return normalizeEventItem(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.events })
      queryClient.invalidateQueries({ queryKey: ['public', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'event'] })
    },
  })
}

export function useUpdateCmsEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      eventId,
      ...payload
    }: UpdateCmsEventPayload): Promise<EventItem> => {
      const trimmedImage =
        payload.imageUrl !== undefined ? nonEmpty(payload.imageUrl) : undefined
      const cleanedImages =
        payload.images !== undefined ? cleanImageList(payload.images) : undefined

      if (USE_MOCK_DB) {
        await delay(180)
        const evt = db.events.find((e) => e.id === eventId)
        if (!evt) throw new Error('Event not found')
        if (payload.title !== undefined) evt.title = payload.title.trim()
        if (payload.description !== undefined) {
          evt.description = payload.description.trim()
        }
        if (payload.eventDate !== undefined) evt.eventDate = payload.eventDate
        if (payload.locationOrLink !== undefined) {
          evt.locationOrLink = payload.locationOrLink.trim()
        }
        if (payload.isVirtual !== undefined) evt.isVirtual = payload.isVirtual
        if (payload.isPublished !== undefined) {
          evt.isPublished = payload.isPublished
        }
        if (trimmedImage) evt.imageUrl = trimmedImage
        if (cleanedImages !== undefined) {
          evt.images = cleanedImages.length > 0 ? cleanedImages : undefined
        }
        return normalizeEventItem(evt)
      }

      const body: Record<string, unknown> = {}
      if (payload.title !== undefined) body.title = payload.title.trim()
      if (payload.description !== undefined) {
        body.description = payload.description.trim()
      }
      if (payload.eventDate !== undefined) body.eventDate = payload.eventDate
      if (payload.locationOrLink !== undefined) {
        body.locationOrLink = payload.locationOrLink.trim()
      }
      if (payload.isVirtual !== undefined) body.isVirtual = payload.isVirtual
      if (payload.isPublished !== undefined) {
        body.isPublished = payload.isPublished
      }
      if (trimmedImage) body.imageUrl = trimmedImage
      if (cleanedImages !== undefined) body.images = cleanedImages

      const raw = await apiClient.patch<unknown>(
        `/cms/events/${encodeURIComponent(eventId)}`,
        body,
      )
      return normalizeEventItem(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.events })
      queryClient.invalidateQueries({ queryKey: ['public', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'event'] })
    },
  })
}

export function useToggleEventPublish() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      input: string | { eventId: string; isPublished: boolean },
    ): Promise<EventItem> => {
      const eventId = typeof input === 'string' ? input : input.eventId
      const cached = queryClient.getQueryData<EventItem[]>(cmsKeys.events)
      const current = cached?.find((e) => e.id === eventId)
      const nextPublished =
        typeof input === 'string' ? !(current?.isPublished ?? false) : input.isPublished

      if (USE_MOCK_DB) {
        await delay(140)
        const evt = db.events.find((e) => e.id === eventId)
        if (!evt) throw new Error('Event not found')
        evt.isPublished = typeof input === 'string' ? !evt.isPublished : input.isPublished
        return normalizeEventItem(evt)
      }

      const raw = await apiClient.patch<unknown>(
        `/cms/events/${encodeURIComponent(eventId)}`,
        { isPublished: nextPublished },
      )
      return normalizeEventItem(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.events })
      queryClient.invalidateQueries({ queryKey: ['public', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'event'] })
    },
  })
}

export function useDeleteCmsEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (eventId: string): Promise<void> => {
      if (USE_MOCK_DB) {
        await delay(160)
        const idx = db.events.findIndex((e) => e.id === eventId)
        if (idx === -1) throw new Error('Event not found')
        db.events.splice(idx, 1)
        return
      }
      await apiClient.delete<unknown>(
        `/cms/events/${encodeURIComponent(eventId)}`,
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.events })
      queryClient.invalidateQueries({ queryKey: ['public', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['public', 'event'] })
    },
  })
}

// ---------------------------------------------------------------------------
// FAQs
// ---------------------------------------------------------------------------

export interface CreateCmsFaqPayload {
  question: string
  answer: string
  category: FaqItem['category']
  isPublished: boolean
  sortOrder?: number
}

export interface UpdateCmsFaqPayload {
  faqId: string
  question?: string
  answer?: string
  category?: FaqItem['category']
  sortOrder?: number
  isPublished?: boolean
}

export function useCmsFaqs() {
  return useQuery({
    queryKey: cmsKeys.faqs,
    queryFn: async (): Promise<FaqItem[]> => {
      if (USE_MOCK_DB) {
        await delay()
        return db.faqs
          .map((item, idx) => normalizeFaqItem(item, idx))
          .sort((a, b) => a.sortOrder - b.sortOrder)
      }
      const raw = await apiClient.get<unknown>('/cms/faqs')
      const list = Array.isArray(raw) ? raw : []
      return list
        .map((item, idx) => normalizeFaqItem(item, idx))
        .sort((a, b) => a.sortOrder - b.sortOrder)
    },
  })
}

export function useCreateCmsFaq() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateCmsFaqPayload): Promise<FaqItem> => {
      const sortOrder = payload.sortOrder ?? 1

      if (USE_MOCK_DB) {
        await delay(180)
        const faq: FaqItem = {
          id: `faq-${Date.now()}`,
          question: payload.question.trim(),
          answer: payload.answer.trim(),
          category: payload.category,
          isPublished: payload.isPublished,
          sortOrder: payload.sortOrder ?? db.faqs.length + 1,
        }
        db.faqs.push(faq)
        return faq
      }

      const raw = await apiClient.post<unknown>('/cms/faqs', {
        question: payload.question.trim(),
        answer: payload.answer.trim(),
        category: payload.category,
        isPublished: payload.isPublished,
        sortOrder,
      })
      return normalizeFaqItem(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.faqs })
      queryClient.invalidateQueries({ queryKey: publicKeys.faqs })
    },
  })
}

export function useUpdateCmsFaq() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      faqId,
      ...payload
    }: UpdateCmsFaqPayload): Promise<FaqItem> => {
      if (USE_MOCK_DB) {
        await delay(160)
        const faq = db.faqs.find((f) => f.id === faqId)
        if (!faq) throw new Error('FAQ not found')
        if (payload.question !== undefined) faq.question = payload.question.trim()
        if (payload.answer !== undefined) faq.answer = payload.answer.trim()
        if (payload.category !== undefined) faq.category = payload.category
        if (payload.sortOrder !== undefined) faq.sortOrder = payload.sortOrder
        if (payload.isPublished !== undefined) {
          faq.isPublished = payload.isPublished
        }
        return normalizeFaqItem(faq)
      }

      const body: Record<string, unknown> = {}
      if (payload.question !== undefined) body.question = payload.question.trim()
      if (payload.answer !== undefined) body.answer = payload.answer.trim()
      if (payload.category !== undefined) body.category = payload.category
      if (payload.sortOrder !== undefined) body.sortOrder = payload.sortOrder
      if (payload.isPublished !== undefined) {
        body.isPublished = payload.isPublished
      }

      const raw = await apiClient.patch<unknown>(
        `/cms/faqs/${encodeURIComponent(faqId)}`,
        body,
      )
      return normalizeFaqItem(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.faqs })
      queryClient.invalidateQueries({ queryKey: publicKeys.faqs })
    },
  })
}

export function useToggleFaqPublish() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      input: string | { faqId: string; isPublished: boolean },
    ): Promise<FaqItem> => {
      const faqId = typeof input === 'string' ? input : input.faqId
      const cached = queryClient.getQueryData<FaqItem[]>(cmsKeys.faqs)
      const current = cached?.find((f) => f.id === faqId)
      const nextPublished =
        typeof input === 'string' ? !(current?.isPublished ?? false) : input.isPublished

      if (USE_MOCK_DB) {
        await delay(140)
        const faq = db.faqs.find((f) => f.id === faqId)
        if (!faq) throw new Error('FAQ not found')
        faq.isPublished = typeof input === 'string' ? !faq.isPublished : input.isPublished
        return normalizeFaqItem(faq)
      }

      const raw = await apiClient.patch<unknown>(
        `/cms/faqs/${encodeURIComponent(faqId)}`,
        { isPublished: nextPublished },
      )
      return normalizeFaqItem(raw)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.faqs })
      queryClient.invalidateQueries({ queryKey: publicKeys.faqs })
    },
  })
}

export function useDeleteCmsFaq() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (faqId: string): Promise<void> => {
      if (USE_MOCK_DB) {
        await delay(160)
        const idx = db.faqs.findIndex((f) => f.id === faqId)
        if (idx === -1) throw new Error('FAQ not found')
        db.faqs.splice(idx, 1)
        return
      }
      await apiClient.delete<unknown>(`/cms/faqs/${encodeURIComponent(faqId)}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.faqs })
      queryClient.invalidateQueries({ queryKey: publicKeys.faqs })
    },
  })
}

export function useReorderCmsFaqs() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      items: { id: string; sortOrder: number }[],
    ): Promise<FaqItem[]> => {
      if (USE_MOCK_DB) {
        await delay(160)
        const orderMap = new Map(items.map((item) => [item.id, item.sortOrder]))
        for (const faq of db.faqs) {
          const nextOrder = orderMap.get(faq.id)
          if (nextOrder !== undefined) {
            faq.sortOrder = nextOrder
          }
        }
        return db.faqs
          .map((item, idx) => normalizeFaqItem(item, idx))
          .sort((a, b) => a.sortOrder - b.sortOrder)
      }

      // Route order matters: call /cms/faqs/reorder, never /cms/faqs/{id}
      const raw = await apiClient.patch<unknown>('/cms/faqs/reorder', { items })
      if (Array.isArray(raw)) {
        return raw
          .map((item, idx) => normalizeFaqItem(item, idx))
          .sort((a, b) => a.sortOrder - b.sortOrder)
      }
      const cached = queryClient.getQueryData<FaqItem[]>(cmsKeys.faqs) ?? []
      const orderMap = new Map(items.map((item) => [item.id, item.sortOrder]))
      return cached
        .map((faq) => ({
          ...faq,
          sortOrder: orderMap.get(faq.id) ?? faq.sortOrder,
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.faqs })
      queryClient.invalidateQueries({ queryKey: publicKeys.faqs })
    },
  })
}

// ---------------------------------------------------------------------------
// CMS Sections (home_hero <-> hero key translation)
// ---------------------------------------------------------------------------

export function useCmsSections() {
  return useQuery({
    queryKey: cmsKeys.sections,
    queryFn: async (): Promise<CmsSection[]> => {
      if (USE_MOCK_DB) {
        await delay()
        return db.cmsSections.map((s) => normalizeAdminCmsSection(s))
      }
      const raw = await apiClient.get<unknown>('/cms/sections')
      return normalizeAdminCmsList(raw)
    },
  })
}

export function useCmsSection(sectionKey: string) {
  return useQuery({
    queryKey: cmsKeys.section(sectionKey),
    enabled: Boolean(sectionKey),
    queryFn: async (): Promise<CmsSection | null> => {
      const normalizedAppKey = fromApiCmsKey(sectionKey)
      if (USE_MOCK_DB) {
        await delay()
        const found = db.cmsSections.find(
          (s) => fromApiCmsKey(s.sectionKey) === normalizedAppKey,
        )
        return found ? normalizeAdminCmsSection(found, normalizedAppKey) : null
      }
      const apiKey = toApiCmsKey(normalizedAppKey)
      const raw = await apiClient.get<unknown>(
        `/cms/sections/${encodeURIComponent(apiKey)}`,
      )
      return raw ? normalizeAdminCmsSection(raw, normalizedAppKey) : null
    },
  })
}

export function useUpdateCmsSection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      sectionKey,
      content,
      updatedBy,
    }: {
      sectionKey: CmsSection['sectionKey']
      content: Record<string, string>
      updatedBy?: string
    }): Promise<CmsSection> => {
      const normalizedAppKey = fromApiCmsKey(sectionKey)

      if (USE_MOCK_DB) {
        await delay(200)
        const sec = db.cmsSections.find(
          (s) => fromApiCmsKey(s.sectionKey) === normalizedAppKey,
        )
        if (!sec) throw new Error('CMS section not found')
        sec.content = { ...sec.content, ...content }
        sec.updatedBy = updatedBy ?? sec.updatedBy ?? 'Article Admin'
        sec.updatedAt = new Date().toISOString()
        return normalizeAdminCmsSection(sec, normalizedAppKey)
      }

      const apiKey = toApiCmsKey(normalizedAppKey)
      const raw = await apiClient.patch<unknown>(
        `/cms/sections/${encodeURIComponent(apiKey)}`,
        { content },
      )
      return normalizeAdminCmsSection(raw, normalizedAppKey)
    },
    onSuccess: (section) => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.sections })
      queryClient.invalidateQueries({
        queryKey: cmsKeys.section(section.sectionKey),
      })
      queryClient.invalidateQueries({ queryKey: ['public', 'cms'] })
    },
  })
}

export function useUpsertCmsSection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      sectionKey,
      content,
      updatedBy,
    }: {
      sectionKey: string
      content: Record<string, string>
      updatedBy?: string
    }): Promise<CmsSection> => {
      const normalizedAppKey = fromApiCmsKey(sectionKey.trim())

      if (USE_MOCK_DB) {
        await delay(200)
        const existing = db.cmsSections.find(
          (s) => fromApiCmsKey(s.sectionKey) === normalizedAppKey,
        )
        if (existing) {
          existing.content = { ...content }
          existing.updatedBy = updatedBy ?? existing.updatedBy ?? 'Article Admin'
          existing.updatedAt = new Date().toISOString()
          return normalizeAdminCmsSection(existing, normalizedAppKey)
        }
        const created = normalizeAdminCmsSection(
          {
            id: `cms-${Date.now()}`,
            sectionKey: normalizedAppKey,
            content,
            updatedBy: updatedBy ?? 'Article Admin',
            updatedAt: new Date().toISOString(),
          },
          normalizedAppKey,
        )
        db.cmsSections.push(created)
        return created
      }

      const apiKey = toApiCmsKey(normalizedAppKey)
      const raw = await apiClient.post<unknown>('/cms/sections', {
        sectionKey: apiKey,
        content,
      })
      return normalizeAdminCmsSection(raw, normalizedAppKey)
    },
    onSuccess: (section) => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.sections })
      queryClient.invalidateQueries({
        queryKey: cmsKeys.section(section.sectionKey),
      })
      queryClient.invalidateQueries({ queryKey: ['public', 'cms'] })
    },
  })
}
