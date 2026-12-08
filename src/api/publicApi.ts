import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { db } from './mockDb'
import type { EnquirySource } from './types'
import { generateReferenceNumber } from '@/lib/utils'

const delay = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms))

export const publicKeys = {
  destinations: ['public', 'destinations'] as const,
  destination: (slug: string) => ['public', 'destination', slug] as const,
  universities: (filters?: { search?: string; country?: string }) =>
    ['public', 'universities', filters] as const,
  university: (id: string) => ['public', 'university', id] as const,
  blogs: ['public', 'blogs'] as const,
  blog: (slug: string) => ['public', 'blog', slug] as const,
  events: ['public', 'events'] as const,
  event: (id: string) => ['public', 'event', id] as const,
  faqs: ['public', 'faqs'] as const,
  cms: (key: string) => ['public', 'cms', key] as const,
}

export function useDestinations() {
  return useQuery({
    queryKey: publicKeys.destinations,
    queryFn: async () => {
      await delay()
      return db.destinations.filter((d) => d.isPublished)
    },
  })
}

export function useDestination(slug: string) {
  return useQuery({
    queryKey: publicKeys.destination(slug),
    queryFn: async () => {
      await delay()
      const dest = db.destinations.find((d) => d.slug === slug && d.isPublished)
      if (!dest) throw new Error('Study destination not found')
      const universities = db.universities.filter((u) =>
        u.country.toLowerCase().includes(dest.country.split(' (')[0].toLowerCase()),
      )
      return { destination: dest, universities }
    },
  })
}

export function useUniversities(filters?: { search?: string; country?: string }) {
  return useQuery({
    queryKey: publicKeys.universities(filters),
    queryFn: async () => {
      await delay()
      let items = [...db.universities]
      if (filters?.country && filters.country !== 'ALL') {
        items = items.filter((u) =>
          u.country.toLowerCase().includes(filters.country!.toLowerCase()),
        )
      }
      if (filters?.search?.trim()) {
        const q = filters.search.toLowerCase()
        items = items.filter(
          (u) =>
            u.name.toLowerCase().includes(q) ||
            u.country.toLowerCase().includes(q) ||
            u.programmes.some((p) => p.courseName.toLowerCase().includes(q)),
        )
      }
      return items
    },
  })
}

export function useUniversity(id: string) {
  return useQuery({
    queryKey: publicKeys.university(id),
    queryFn: async () => {
      await delay()
      const uni = db.universities.find((u) => u.id === id)
      if (!uni) throw new Error('University not found')
      return uni
    },
  })
}

export function usePublicBlogs() {
  return useQuery({
    queryKey: publicKeys.blogs,
    queryFn: async () => {
      await delay()
      return db.blogs.filter((b) => b.status === 'APPROVED')
    },
  })
}

export function usePublicBlog(slug: string) {
  return useQuery({
    queryKey: publicKeys.blog(slug),
    queryFn: async () => {
      await delay()
      const post = db.blogs.find((b) => b.slug === slug && b.status === 'APPROVED')
      if (!post) throw new Error('Article not found')
      return post
    },
  })
}

export function usePublicEvents() {
  return useQuery({
    queryKey: publicKeys.events,
    queryFn: async () => {
      await delay()
      return db.events.filter((e) => e.isPublished)
    },
  })
}

export function usePublicEvent(id: string) {
  return useQuery({
    queryKey: publicKeys.event(id),
    queryFn: async () => {
      await delay()
      const evt = db.events.find((e) => e.id === id && e.isPublished)
      if (!evt) throw new Error('Event not found')
      return evt
    },
  })
}

export function usePublicFaqs() {
  return useQuery({
    queryKey: publicKeys.faqs,
    queryFn: async () => {
      await delay()
      return db.faqs
        .filter((f) => f.isPublished)
        .sort((a, b) => a.sortOrder - b.sortOrder)
    },
  })
}

export function useCmsSection(sectionKey: 'about_us' | 'home_hero' | 'contact_info') {
  return useQuery({
    queryKey: publicKeys.cms(sectionKey),
    queryFn: async () => {
      await delay(100)
      return db.cmsSections.find((s) => s.sectionKey === sectionKey) ?? null
    },
  })
}

export interface CreateEnquiryPayload {
  fullName: string
  email: string
  phone: string
  countryCode: string
  destinationCountry: string
  universityId?: string | null
  universityName?: string | null
  programmeInterest: string
  studyLevel: string
  intake?: string | null
  message: string
  source: EnquirySource
  consentGiven: boolean
}

export function useSubmitEnquiry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateEnquiryPayload) => {
      await delay(260)
      const duplicate = db.enquiries.find(
        (e) =>
          e.email.toLowerCase() === payload.email.toLowerCase() &&
          e.universityId === (payload.universityId ?? null) &&
          e.leadStatus !== 'Closed',
      )
      const referenceNumber = generateReferenceNumber()
      const newEnquiry = {
        id: `enq-${Date.now()}`,
        referenceNumber,
        studentUserId: null,
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.phone,
        countryCode: payload.countryCode,
        destinationCountry: payload.destinationCountry,
        universityId: payload.universityId ?? null,
        universityName: payload.universityName ?? null,
        programmeInterest: payload.programmeInterest,
        studyLevel: payload.studyLevel,
        intake: payload.intake ?? null,
        message: payload.message,
        source: payload.source,
        leadStatus: 'New Lead' as const,
        studentFacingStatus: 'Received — Pending Advisor Review',
        registrationStatus: 'Not Invited' as const,
        assignedRepId: null,
        assignedRepName: null,
        consentGiven: payload.consentGiven,
        createdAt: new Date().toISOString(),
      }
      db.enquiries.unshift(newEnquiry)
      return { enquiry: newEnquiry, duplicateDetected: Boolean(duplicate) }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm'] })
    },
  })
}

export interface AiDeepSearchResult {
  summary: string
  disclaimer: string
  universities: typeof db.universities
  sources: { title: string; url: string; retrievedAt: string }[]
}

export function useAiDeepSearch() {
  return useMutation({
    mutationFn: async ({
      query,
      country,
    }: {
      query: string
      country?: string
    }): Promise<AiDeepSearchResult> => {
      await delay(450)
      const q = query.toLowerCase()
      const matched = db.universities.filter((u) => {
        const matchesCountry =
          !country || country === 'ALL' || u.country.toLowerCase().includes(country.toLowerCase())
        const matchesText =
          u.name.toLowerCase().includes(q) ||
          u.country.toLowerCase().includes(q) ||
          (u.overview ?? '').toLowerCase().includes(q) ||
          u.programmes.some((p) => p.courseName.toLowerCase().includes(q))
        return matchesCountry && (matchesText || q.split(' ').some((w) => w.length > 3 && u.country.toLowerCase().includes(w)))
      })

      const results = matched.length > 0 ? matched : db.universities.slice(0, 3)

      return {
        summary: `Based on cached institutional records and approved educational sources for "${query}", ${results.length} matching institutions were found. Key admission requirements typically include verified academic transcripts, English proficiency (IELTS/TOEFL or eligible WAEC waivers), and early financial/visa planning. Where exact tuition or deadlines are missing from public APIs, FESHIA marks them unavailable and recommends confirming with a consultant.`,
        disclaimer: db.settings.aiDisclaimerText,
        universities: results,
        sources: results.map((u) => ({
          title: `${u.name} — Official Portal & ${u.sources[0]?.provider ?? 'Directory'}`,
          url: u.website ?? u.sources[0]?.sourceUrl ?? 'https://feshia.com',
          retrievedAt: u.sources[0]?.lastSyncedAt ?? new Date().toISOString(),
        })),
      }
    },
  })
}
