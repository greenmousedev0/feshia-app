import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { db } from './mockDb'
import type { BlogPost, CmsSection, EventItem, FaqItem } from './types'

const delay = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms))

export const cmsKeys = {
  all: ['cms'] as const,
  blogs: ['cms', 'blogs'] as const,
  events: ['cms', 'events'] as const,
  faqs: ['cms', 'faqs'] as const,
  sections: ['cms', 'sections'] as const,
}

export function useCmsBlogs() {
  return useQuery({
    queryKey: cmsKeys.blogs,
    queryFn: async () => {
      await delay()
      return [...db.blogs]
    },
  })
}

export function useSaveCmsBlog() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      title: string
      category: string
      excerpt: string
      content: string
      status: BlogPost['status']
      authorId: string
      authorName: string
    }) => {
      await delay(220)
      const post: BlogPost = {
        id: `blog-${Date.now()}`,
        title: payload.title,
        slug: payload.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, ''),
        excerpt: payload.excerpt,
        content: payload.content,
        coverImage:
          'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1000&q=80',
        authorId: payload.authorId,
        authorName: payload.authorName,
        authorType: 'ADMIN',
        category: payload.category,
        status: payload.status,
        publishedAt: payload.status === 'APPROVED' ? new Date().toISOString() : null,
      }
      db.blogs.unshift(post)
      return post
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.blogs })
      queryClient.invalidateQueries({ queryKey: ['public', 'blogs'] })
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
    }) => {
      await delay(200)
      const blog = db.blogs.find((b) => b.id === blogId)
      if (!blog) throw new Error('Blog not found')
      blog.status = decision
      blog.rejectionReason = decision === 'REJECTED' ? (rejectionReason ?? 'Needs revision') : null
      blog.publishedAt = decision === 'APPROVED' ? new Date().toISOString() : null
      return blog
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.blogs })
      queryClient.invalidateQueries({ queryKey: ['public', 'blogs'] })
    },
  })
}

export function useCmsEvents() {
  return useQuery({
    queryKey: cmsKeys.events,
    queryFn: async () => {
      await delay()
      return [...db.events]
    },
  })
}

export function useCreateCmsEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      payload: Omit<EventItem, 'id' | 'imageUrl'> & { imageUrl?: string },
    ) => {
      await delay(200)
      const evt: EventItem = {
        id: `evt-${Date.now()}`,
        title: payload.title,
        description: payload.description,
        imageUrl:
          payload.imageUrl ||
          'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80',
        eventDate: payload.eventDate,
        locationOrLink: payload.locationOrLink,
        isVirtual: payload.isVirtual,
        isPublished: payload.isPublished,
      }
      db.events.unshift(evt)
      return evt
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.events })
      queryClient.invalidateQueries({ queryKey: ['public', 'events'] })
    },
  })
}

export function useToggleEventPublish() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (eventId: string) => {
      await delay(140)
      const evt = db.events.find((e) => e.id === eventId)
      if (!evt) throw new Error('Event not found')
      evt.isPublished = !evt.isPublished
      return evt
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.events })
      queryClient.invalidateQueries({ queryKey: ['public', 'events'] })
    },
  })
}

export function useCmsFaqs() {
  return useQuery({
    queryKey: cmsKeys.faqs,
    queryFn: async () => {
      await delay()
      return [...db.faqs].sort((a, b) => a.sortOrder - b.sortOrder)
    },
  })
}

export function useCreateCmsFaq() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Omit<FaqItem, 'id' | 'sortOrder'>) => {
      await delay(180)
      const faq: FaqItem = {
        id: `faq-${Date.now()}`,
        ...payload,
        sortOrder: db.faqs.length + 1,
      }
      db.faqs.push(faq)
      return faq
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.faqs })
      queryClient.invalidateQueries({ queryKey: ['public', 'faqs'] })
    },
  })
}

export function useToggleFaqPublish() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (faqId: string) => {
      await delay(140)
      const faq = db.faqs.find((f) => f.id === faqId)
      if (!faq) throw new Error('FAQ not found')
      faq.isPublished = !faq.isPublished
      return faq
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.faqs })
      queryClient.invalidateQueries({ queryKey: ['public', 'faqs'] })
    },
  })
}

export function useCmsSections() {
  return useQuery({
    queryKey: cmsKeys.sections,
    queryFn: async () => {
      await delay()
      return [...db.cmsSections]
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
      updatedBy: string
    }) => {
      await delay(200)
      const sec = db.cmsSections.find((s) => s.sectionKey === sectionKey)
      if (!sec) throw new Error('CMS section not found')
      sec.content = { ...sec.content, ...content }
      sec.updatedBy = updatedBy
      sec.updatedAt = new Date().toISOString()
      return sec
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cmsKeys.sections })
      queryClient.invalidateQueries({ queryKey: ['public', 'cms'] })
    },
  })
}
