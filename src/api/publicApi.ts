import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  apiClient,
  delay,
  extractPaginationMeta,
  unwrapEnvelope,
  USE_MOCK_DB,
} from './client'
import { db } from './mockDb'
import type {
  AdmissionRequirement,
  BlogPost,
  CmsSection,
  EnquirySource,
  EventItem,
  FaqItem,
  PaginatedResult,
  Programme,
  Scholarship,
  StudyDestination,
  University,
  UniversitySource,
} from './types'
import { generateReferenceNumber } from '@/lib/utils'

export const DEFAULT_AI_DISCLAIMER =
  'FESHIA AI responses are generated from approved educational sources for informational research only and do not guarantee university admission or visa approval.'

const DEFAULT_DESTINATION_IMAGE =
  'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=80'
const DEFAULT_BLOG_IMAGE =
  'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=80'
const DEFAULT_EVENT_IMAGE =
  'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80'

const DESTINATION_PRESENTATION: Record<
  string,
  { tagline: string; imageUrl: string }
> = {
  'united-kingdom': {
    tagline: 'World-renowned Russell Group universities & 2-year Graduate Route',
    imageUrl:
      'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1200&q=80',
  },
  'united-states': {
    tagline: 'Flexible liberal arts, STEM OPT extensions & research funding',
    imageUrl:
      'https://images.unsplash.com/photo-1534430480872-3498386e7856?auto=format&fit=crop&w=1200&q=80',
  },
  canada: {
    tagline: 'Co-op work-integrated learning & clear post-study pathways',
    imageUrl:
      'https://images.unsplash.com/photo-1517935706615-2717063c2225?auto=format&fit=crop&w=1200&q=80',
  },
  germany: {
    tagline: 'Low-tuition public universities & engineering excellence',
    imageUrl:
      'https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=1200&q=80',
  },
  china: {
    tagline: 'CSC scholarships, English-taught MBBS & engineering hubs',
    imageUrl:
      'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?auto=format&fit=crop&w=1200&q=80',
  },
  russia: {
    tagline: 'Affordable medical, aviation & STEM degree programmes',
    imageUrl:
      'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&w=1200&q=80',
  },
}

const CMS_TITLE_MAP: Record<string, string> = {
  home_hero: 'Home Hero Banner',
  about_us: 'About Us Page',
  contact_info: 'Official Contact Information',
  our_story: 'Our Story',
  what_we_do: 'What We Do',
  our_mission: 'Our Mission',
  our_vision: 'Our Vision',
}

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

function asNullableString(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const str = String(value).trim()
  return str.length > 0 ? str : null
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0)
}

function lookupDestinationMeta(slug: string, country: string) {
  const normalizedSlug = slug.trim().toLowerCase()
  if (DESTINATION_PRESENTATION[normalizedSlug]) {
    return DESTINATION_PRESENTATION[normalizedSlug]
  }
  const cleanCountry = country.split(' (')[0].trim().toLowerCase()
  const countryKey = cleanCountry.replace(/\s+/g, '-')
  if (DESTINATION_PRESENTATION[countryKey]) {
    return DESTINATION_PRESENTATION[countryKey]
  }
  if (cleanCountry.includes('united states') || cleanCountry === 'usa') {
    return DESTINATION_PRESENTATION['united-states']
  }
  if (cleanCountry.includes('united kingdom') || cleanCountry === 'uk') {
    return DESTINATION_PRESENTATION['united-kingdom']
  }
  return null
}

export function normalizeDestination(rawInput: unknown): StudyDestination {
  const raw = asRecord(rawInput)
  const country = asString(raw.country, 'Study Destination')
  const slug =
    nonEmpty(raw.slug) ??
    country
      .split(' (')[0]
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
  const meta = lookupDestinationMeta(slug, country)

  return {
    id: asString(raw.id, slug || 'dest'),
    country,
    slug,
    tagline:
      nonEmpty(raw.tagline) ??
      meta?.tagline ??
      `Explore verified university pathways in ${country}`,
    description: asString(raw.description),
    tuitionInfo: asString(raw.tuitionInfo),
    costOfLiving: asString(raw.costOfLiving),
    educationStructure: asString(raw.educationStructure),
    visaGuidance: asString(raw.visaGuidance),
    imageUrl: nonEmpty(raw.imageUrl) ?? meta?.imageUrl ?? DEFAULT_DESTINATION_IMAGE,
    isPublished: raw.isPublished !== undefined ? Boolean(raw.isPublished) : true,
  }
}

function normalizeUniversitySource(rawInput: unknown): UniversitySource {
  const raw = asRecord(rawInput)
  return {
    id: asString(raw.id),
    universityId: asString(raw.universityId),
    provider: (nonEmpty(raw.provider) ?? 'Hipo') as UniversitySource['provider'],
    sourceUrl: asString(raw.sourceUrl),
    lastSyncedAt: asString(raw.lastSyncedAt),
  }
}

function normalizeProgramme(rawInput: unknown): Programme {
  const raw = asRecord(rawInput)
  return {
    id: asString(raw.id),
    universityId: asString(raw.universityId),
    courseName: asString(raw.courseName),
    subjectArea: asNullableString(raw.subjectArea),
    level: asString(raw.level, 'Programme'),
    duration: asNullableString(raw.duration),
    studyMode: asNullableString(raw.studyMode),
    requirements: asNullableString(raw.requirements),
    entryRequirementsUrl: asNullableString(raw.entryRequirementsUrl),
    tuition: asNullableString(raw.tuition),
    intakes: asNullableString(raw.intakes),
    source: asNullableString(raw.source),
    verifiedAt: asNullableString(raw.verifiedAt),
  }
}

function normalizeAdmissionRequirement(rawInput: unknown): AdmissionRequirement {
  const raw = asRecord(rawInput)
  return {
    id: asString(raw.id),
    universityId: nonEmpty(raw.universityId) ?? undefined,
    programmeId: asNullableString(raw.programmeId),
    requirementType: asString(raw.requirementType),
    description: asString(raw.description),
    sourceUrl: asNullableString(raw.sourceUrl),
    verifiedAt: asNullableString(raw.verifiedAt),
  }
}

function normalizeScholarship(rawInput: unknown): Scholarship {
  const raw = asRecord(rawInput)
  return {
    id: asString(raw.id),
    universityId: nonEmpty(raw.universityId) ?? undefined,
    programmeId: asNullableString(raw.programmeId),
    name: asString(raw.name),
    eligibility: asNullableString(raw.eligibility),
    value: asNullableString(raw.value),
    currency: asNullableString(raw.currency),
    deadline: asNullableString(raw.deadline),
    sourceUrl: asNullableString(raw.sourceUrl),
    verifiedAt: asNullableString(raw.verifiedAt),
  }
}

export function normalizeUniversity(rawInput: unknown): University {
  const raw = asRecord(rawInput)
  return {
    id: asString(raw.id),
    name: asString(raw.name),
    country: asString(raw.country),
    city: asNullableString(raw.city),
    stateProvince: asNullableString(raw.stateProvince),
    address: asNullableString(raw.address),
    institutionType: asNullableString(raw.institutionType),
    website: asNullableString(raw.website),
    domain: asNullableString(raw.domain),
    overview: asNullableString(raw.overview),
    logoUrl: asNullableString(raw.logoUrl),
    isFeatured: Boolean(raw.isFeatured),
    verificationStatus: asNullableString(raw.verificationStatus),
    lastVerifiedAt: asNullableString(raw.lastVerifiedAt),
    sources: Array.isArray(raw.sources)
      ? raw.sources.map(normalizeUniversitySource)
      : [],
    programmes: Array.isArray(raw.programmes)
      ? raw.programmes.map(normalizeProgramme)
      : [],
    admissionRequirements: Array.isArray(raw.admissionRequirements)
      ? raw.admissionRequirements.map(normalizeAdmissionRequirement)
      : [],
    scholarships: Array.isArray(raw.scholarships)
      ? raw.scholarships.map(normalizeScholarship)
      : [],
    tuitionDisclaimer: asNullableString(raw.tuitionDisclaimer),
  }
}

export interface DirectoryCountryCount {
  country: string
  count: number
}

export interface PublicCountriesResult {
  featuredCountries: string[]
  allDirectoryCountries: DirectoryCountryCount[]
  countries: string[]
}

function parseCountryEntry(item: unknown): DirectoryCountryCount | null {
  if (typeof item === 'string') {
    const trimmed = item.trim()
    return trimmed ? { country: trimmed, count: 0 } : null
  }
  const record = asRecord(item)
  const country = nonEmpty(record.country) ?? nonEmpty(record.name)
  if (!country) return null
  const count =
    typeof record.count === 'number' && Number.isFinite(record.count)
      ? record.count
      : 0
  return { country, count }
}

export function normalizeCountriesResponse(rawInput: unknown): PublicCountriesResult {
  const featuredCountries: string[] = []
  const directoryMap = new Map<string, DirectoryCountryCount>()

  const addFeatured = (list: unknown) => {
    if (!Array.isArray(list)) return
    for (const item of list) {
      const parsed = parseCountryEntry(item)
      if (parsed && !featuredCountries.includes(parsed.country)) {
        featuredCountries.push(parsed.country)
      }
    }
  }

  const addDirectory = (list: unknown) => {
    if (!Array.isArray(list)) return
    for (const item of list) {
      const parsed = parseCountryEntry(item)
      if (!parsed) continue
      const key = parsed.country.toLowerCase()
      const existing = directoryMap.get(key)
      if (!existing || parsed.count > existing.count) {
        directoryMap.set(key, parsed)
      }
    }
  }

  if (Array.isArray(rawInput)) {
    addFeatured(rawInput)
    addDirectory(rawInput)
  } else {
    const record = asRecord(rawInput)
    addFeatured(record.countries)
    addDirectory(record.allDirectoryCountries)
    if (directoryMap.size === 0 && Array.isArray(record.countries)) {
      addDirectory(record.countries)
    }
  }

  const allDirectoryCountries = Array.from(directoryMap.values()).sort((a, b) =>
    a.country.localeCompare(b.country),
  )

  const mergedCountries = [...featuredCountries]
  for (const item of allDirectoryCountries) {
    if (!mergedCountries.some((c) => c.toLowerCase() === item.country.toLowerCase())) {
      mergedCountries.push(item.country)
    }
  }

  return {
    featuredCountries,
    allDirectoryCountries,
    countries: mergedCountries,
  }
}

export function normalizeBlogPost(rawInput: unknown): BlogPost {
  const raw = asRecord(rawInput)
  const images = stringList(raw.images)
  const authorType = raw.authorType === 'STUDENT' ? 'STUDENT' : 'ADMIN'
  const fallbackAuthor =
    authorType === 'STUDENT' ? 'Student Contributor' : 'FESHIA Editorial'

  return {
    id: asString(raw.id),
    title: asString(raw.title),
    slug: asString(raw.slug),
    content: asString(raw.content),
    excerpt: asString(raw.excerpt),
    coverImage: nonEmpty(raw.coverImage) ?? images[0] ?? DEFAULT_BLOG_IMAGE,
    images,
    authorId: asString(raw.authorId),
    authorName: nonEmpty(raw.authorName) ?? fallbackAuthor,
    authorType,
    category: asString(raw.category, 'Admissions'),
    status: (nonEmpty(raw.status) ?? 'APPROVED') as BlogPost['status'],
    rejectionReason: asNullableString(raw.rejectionReason),
    publishedAt: asNullableString(raw.publishedAt),
  }
}

export function normalizeEventItem(rawInput: unknown): EventItem {
  const raw = asRecord(rawInput)
  const images = stringList(raw.images)
  return {
    id: asString(raw.id),
    title: asString(raw.title),
    description: asString(raw.description),
    imageUrl: nonEmpty(raw.imageUrl) ?? images[0] ?? DEFAULT_EVENT_IMAGE,
    images,
    eventDate: asString(raw.eventDate),
    locationOrLink: asString(raw.locationOrLink),
    isVirtual: Boolean(raw.isVirtual),
    isPublished: raw.isPublished !== undefined ? Boolean(raw.isPublished) : true,
  }
}

export function normalizeFaqItem(rawInput: unknown, index = 0): FaqItem {
  const raw = asRecord(rawInput)
  const sortOrder =
    typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder)
      ? raw.sortOrder
      : index
  return {
    id: asString(raw.id),
    question: asString(raw.question),
    answer: asString(raw.answer),
    category: (nonEmpty(raw.category) ?? 'Admissions') as FaqItem['category'],
    sortOrder,
    isPublished: raw.isPublished !== undefined ? Boolean(raw.isPublished) : true,
  }
}

export function toApiCmsKey(sectionKey: string): string {
  return sectionKey === 'home_hero' ? 'hero' : sectionKey
}

export function fromApiCmsKey(sectionKey: string): string {
  return sectionKey === 'hero' ? 'home_hero' : sectionKey
}

function normalizeCmsContent(rawContent: unknown): Record<string, string> {
  if (typeof rawContent === 'string') {
    return { body: rawContent }
  }
  const record = asRecord(rawContent)
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(record)) {
    if (value === null || value === undefined) {
      result[key] = ''
    } else if (typeof value === 'string') {
      result[key] = value
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      result[key] = String(value)
    } else {
      result[key] = JSON.stringify(value)
    }
  }
  return result
}

export function normalizeCmsSection(
  rawInput: unknown,
  fallbackKey?: string,
): CmsSection {
  if (typeof rawInput === 'string') {
    const mappedKey = fromApiCmsKey(fallbackKey ?? 'section')
    return {
      id: mappedKey,
      sectionKey: mappedKey,
      title: CMS_TITLE_MAP[mappedKey] ?? mappedKey,
      content: { body: rawInput },
      updatedBy: 'Article Admin',
      updatedAt: '',
    }
  }

  const raw = asRecord(rawInput)
  const rawKey = nonEmpty(raw.sectionKey) ?? nonEmpty(raw.key) ?? fallbackKey ?? ''
  const sectionKey = fromApiCmsKey(rawKey)
  const hasExplicitContent = 'content' in raw && raw.content !== undefined

  return {
    id: nonEmpty(raw.id) ?? sectionKey,
    sectionKey,
    title: nonEmpty(raw.title) ?? CMS_TITLE_MAP[sectionKey] ?? sectionKey,
    content: normalizeCmsContent(hasExplicitContent ? raw.content : raw),
    updatedBy: nonEmpty(raw.updatedBy) ?? 'Article Admin',
    updatedAt: nonEmpty(raw.updatedAt) ?? '',
  }
}

function normalizeCmsList(rawInput: unknown): CmsSection[] {
  if (Array.isArray(rawInput)) {
    return rawInput.map((item) => normalizeCmsSection(item))
  }
  const record = asRecord(rawInput)
  if (Array.isArray(record.sections)) {
    return record.sections.map((item) => normalizeCmsSection(item))
  }
  return Object.entries(record).map(([key, value]) =>
    normalizeCmsSection(value, key),
  )
}

export interface UniversityListFilters {
  search?: string
  country?: string
  featured?: boolean
  page?: number
  limit?: number
}

export interface BlogListFilters {
  page?: number
  limit?: number
  search?: string
  category?: string
}

export interface EventListFilters {
  timeframe?: 'upcoming' | 'past' | 'all'
  page?: number
  limit?: number
  search?: string
}

export const publicKeys = {
  destinations: ['public', 'destinations'] as const,
  destination: (slug: string) => ['public', 'destination', slug] as const,
  countries: ['public', 'countries'] as const,
  universities: (filters?: UniversityListFilters) =>
    ['public', 'universities', filters] as const,
  university: (id: string) => ['public', 'university', id] as const,
  blogs: (filters?: BlogListFilters) =>
    filters ? (['public', 'blogs', filters] as const) : (['public', 'blogs'] as const),
  blog: (slug: string) => ['public', 'blog', slug] as const,
  events: (filters?: EventListFilters) =>
    filters ? (['public', 'events', filters] as const) : (['public', 'events'] as const),
  event: (id: string) => ['public', 'event', id] as const,
  faqs: ['public', 'faqs'] as const,
  cms: (key: string) => ['public', 'cms', key] as const,
  cmsSections: (keys?: string[]) => ['public', 'cms', 'sections', keys] as const,
}

export function useDestinations() {
  return useQuery({
    queryKey: publicKeys.destinations,
    queryFn: async () => {
      if (USE_MOCK_DB) {
        await delay()
        return db.destinations
          .filter((d) => d.isPublished)
          .map(normalizeDestination)
      }
      const raw = await apiClient.get<unknown[]>('/public/destinations')
      return (Array.isArray(raw) ? raw : []).map(normalizeDestination)
    },
  })
}

export function useDestination(slug: string) {
  return useQuery({
    queryKey: publicKeys.destination(slug),
    enabled: Boolean(slug),
    queryFn: async () => {
      if (USE_MOCK_DB) {
        await delay()
        const dest = db.destinations.find((d) => d.slug === slug && d.isPublished)
        if (!dest) throw new Error('Study destination not found')
        const universities = db.universities
          .filter((u) =>
            u.country.toLowerCase().includes(dest.country.split(' (')[0].toLowerCase()),
          )
          .map(normalizeUniversity)
        return { destination: normalizeDestination(dest), universities }
      }

      const raw = await apiClient.get<unknown>(`/public/destinations/${encodeURIComponent(slug)}`)
      const record = asRecord(raw)
      const destRaw = 'destination' in record && record.destination ? record.destination : raw
      const destination = normalizeDestination(destRaw)

      if (Array.isArray(record.universities)) {
        return {
          destination,
          universities: record.universities.map(normalizeUniversity),
        }
      }

      const shortCountry = destination.country.split(' (')[0].trim()
      const uniList = await apiClient.get<unknown[]>('/public/universities', {
        params: {
          country: shortCountry || undefined,
          page: 1,
          limit: 24,
        },
      })

      return {
        destination,
        universities: (Array.isArray(uniList) ? uniList : []).map(normalizeUniversity),
      }
    },
  })
}

export function usePublicCountries() {
  return useQuery({
    queryKey: publicKeys.countries,
    queryFn: async (): Promise<PublicCountriesResult> => {
      if (USE_MOCK_DB) {
        await delay()
        const featured = db.destinations
          .filter((d) => d.isPublished)
          .map((d) => d.country.split(' (')[0].trim())
        const counts = new Map<string, number>()
        for (const uni of db.universities) {
          counts.set(uni.country, (counts.get(uni.country) ?? 0) + 1)
        }
        return normalizeCountriesResponse({
          countries: featured,
          allDirectoryCountries: Array.from(counts.entries()).map(([country, count]) => ({
            country,
            count,
          })),
        })
      }
      const raw = await apiClient.get<unknown>('/public/countries')
      return normalizeCountriesResponse(raw)
    },
  })
}

async function fetchUniversitiesPage(
  filters?: UniversityListFilters,
): Promise<PaginatedResult<University>> {
  const page = filters?.page ?? 1
  const limit = filters?.limit ?? (filters?.featured ? 20 : 24)
  const trimmedSearch = filters?.search?.trim()
  const country =
    filters?.country && filters.country !== 'ALL' ? filters.country.trim() : undefined

  if (USE_MOCK_DB) {
    await delay()
    let items = db.universities.map(normalizeUniversity)
    if (filters?.featured) {
      items = items.filter((u) => u.isFeatured)
    }
    if (country) {
      items = items.filter((u) =>
        u.country.toLowerCase().includes(country.toLowerCase()),
      )
    }
    if (trimmedSearch) {
      const q = trimmedSearch.toLowerCase()
      items = items.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.country.toLowerCase().includes(q) ||
          u.programmes.some((p) => p.courseName.toLowerCase().includes(q)),
      )
    }
    const start = (page - 1) * limit
    const paged = items.slice(start, start + limit)
    return {
      items: paged,
      meta: {
        total: items.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(items.length / limit)),
      },
    }
  }

  const rawPayload = await apiClient.getRaw<unknown>('/public/universities', {
    params: {
      search: trimmedSearch || undefined,
      country,
      featured: filters?.featured ? true : undefined,
      page,
      limit,
    },
  })
  const rawList = unwrapEnvelope<unknown[]>(rawPayload)
  const items = (Array.isArray(rawList) ? rawList : []).map(normalizeUniversity)
  const meta = extractPaginationMeta(rawPayload, page, limit, items.length)
  return { items, meta }
}

export function useUniversitiesPage(filters?: UniversityListFilters) {
  return useQuery({
    queryKey: publicKeys.universities(filters),
    queryFn: () => fetchUniversitiesPage(filters),
  })
}

export function useUniversities(filters?: UniversityListFilters) {
  return useQuery({
    queryKey: publicKeys.universities(filters),
    queryFn: async () => {
      const res = await fetchUniversitiesPage(filters)
      return res.items
    },
  })
}

export function useUniversity(id: string) {
  return useQuery({
    queryKey: publicKeys.university(id),
    enabled: Boolean(id),
    queryFn: async () => {
      if (USE_MOCK_DB) {
        await delay()
        const uni = db.universities.find((u) => u.id === id)
        if (!uni) throw new Error('University not found')
        return normalizeUniversity(uni)
      }
      const raw = await apiClient.get<unknown>(`/public/universities/${encodeURIComponent(id)}`)
      return normalizeUniversity(raw)
    },
  })
}

async function fetchBlogsPage(
  filters?: BlogListFilters,
): Promise<PaginatedResult<BlogPost>> {
  const page = filters?.page ?? 1
  const limit = filters?.limit ?? 20
  const search = filters?.search?.trim()
  const category =
    filters?.category && filters.category !== 'ALL'
      ? filters.category.trim()
      : undefined

  if (USE_MOCK_DB) {
    await delay()
    let items = db.blogs
      .filter((b) => b.status === 'APPROVED')
      .map(normalizeBlogPost)
    if (category) {
      items = items.filter((b) => b.category.toLowerCase() === category.toLowerCase())
    }
    if (search) {
      const q = search.toLowerCase()
      items = items.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.excerpt.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q),
      )
    }
    const start = (page - 1) * limit
    const paged = items.slice(start, start + limit)
    return {
      items: paged,
      meta: {
        total: items.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(items.length / limit)),
      },
    }
  }

  const rawPayload = await apiClient.getRaw<unknown>('/public/blogs', {
    params: {
      page,
      limit,
      search: search || undefined,
      category,
    },
  })
  const rawList = unwrapEnvelope<unknown[]>(rawPayload)
  const items = (Array.isArray(rawList) ? rawList : []).map(normalizeBlogPost)
  const meta = extractPaginationMeta(rawPayload, page, limit, items.length)
  return { items, meta }
}

export function usePublicBlogsPage(filters?: BlogListFilters) {
  return useQuery({
    queryKey: publicKeys.blogs(filters),
    queryFn: () => fetchBlogsPage(filters),
  })
}

export function usePublicBlogs(filters?: BlogListFilters) {
  return useQuery({
    queryKey: publicKeys.blogs(filters),
    queryFn: async () => {
      const res = await fetchBlogsPage(filters)
      return res.items
    },
  })
}

export function usePublicBlog(slug: string) {
  return useQuery({
    queryKey: publicKeys.blog(slug),
    enabled: Boolean(slug),
    queryFn: async () => {
      if (USE_MOCK_DB) {
        await delay()
        const post = db.blogs.find((b) => b.slug === slug && b.status === 'APPROVED')
        if (!post) throw new Error('Article not found')
        return normalizeBlogPost(post)
      }
      const raw = await apiClient.get<unknown>(`/public/blogs/${encodeURIComponent(slug)}`)
      return normalizeBlogPost(raw)
    },
  })
}

async function fetchEventsPage(
  filters?: EventListFilters,
): Promise<PaginatedResult<EventItem>> {
  const timeframe = filters?.timeframe ?? 'upcoming'
  const page = filters?.page ?? 1
  const limit = filters?.limit ?? 12
  const search = filters?.search?.trim()

  if (USE_MOCK_DB) {
    await delay()
    let items = db.events.filter((e) => e.isPublished).map(normalizeEventItem)
    if (search) {
      const q = search.toLowerCase()
      items = items.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q),
      )
    }
    const start = (page - 1) * limit
    const paged = items.slice(start, start + limit)
    return {
      items: paged,
      meta: {
        total: items.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(items.length / limit)),
      },
    }
  }

  const rawPayload = await apiClient.getRaw<unknown>('/public/events', {
    params: {
      timeframe,
      page,
      limit,
      search: search || undefined,
    },
  })
  const rawList = unwrapEnvelope<unknown[]>(rawPayload)
  const items = (Array.isArray(rawList) ? rawList : []).map(normalizeEventItem)
  const meta = extractPaginationMeta(rawPayload, page, limit, items.length)
  return { items, meta }
}

export function usePublicEventsPage(filters?: EventListFilters) {
  return useQuery({
    queryKey: publicKeys.events(filters),
    queryFn: () => fetchEventsPage(filters),
  })
}

export function usePublicEvents(filters?: EventListFilters) {
  return useQuery({
    queryKey: publicKeys.events(filters),
    queryFn: async () => {
      const res = await fetchEventsPage(filters)
      return res.items
    },
  })
}

export function usePublicEvent(id: string) {
  return useQuery({
    queryKey: publicKeys.event(id),
    enabled: Boolean(id),
    queryFn: async () => {
      if (USE_MOCK_DB) {
        await delay()
        const evt = db.events.find((e) => e.id === id && e.isPublished)
        if (!evt) throw new Error('Event not found')
        return normalizeEventItem(evt)
      }
      const raw = await apiClient.get<unknown>(`/public/events/${encodeURIComponent(id)}`)
      return normalizeEventItem(raw)
    },
  })
}

export function usePublicFaqs() {
  return useQuery({
    queryKey: publicKeys.faqs,
    queryFn: async () => {
      if (USE_MOCK_DB) {
        await delay()
        return db.faqs
          .filter((f) => f.isPublished)
          .map((f, idx) => normalizeFaqItem(f, idx))
          .sort((a, b) => a.sortOrder - b.sortOrder)
      }
      const raw = await apiClient.get<unknown[]>('/public/faqs')
      return (Array.isArray(raw) ? raw : [])
        .map((f, idx) => normalizeFaqItem(f, idx))
        .sort((a, b) => a.sortOrder - b.sortOrder)
    },
  })
}

export function useCmsSections(keys?: string[]) {
  return useQuery({
    queryKey: publicKeys.cmsSections(keys),
    queryFn: async () => {
      if (USE_MOCK_DB) {
        await delay(100)
        const all = db.cmsSections.map((s) => normalizeCmsSection(s))
        if (!keys || keys.length === 0) return all
        return all.filter((s) => keys.includes(s.sectionKey))
      }
      const apiKeys = keys?.map(toApiCmsKey).join(',')
      const raw = await apiClient.get<unknown>('/public/cms', {
        params: apiKeys ? { keys: apiKeys } : undefined,
      })
      return normalizeCmsList(raw)
    },
  })
}

export function useCmsSection(sectionKey: string) {
  return useQuery({
    queryKey: publicKeys.cms(sectionKey),
    enabled: Boolean(sectionKey),
    queryFn: async () => {
      if (USE_MOCK_DB) {
        await delay(100)
        const found = db.cmsSections.find((s) => s.sectionKey === sectionKey)
        return found ? normalizeCmsSection(found, sectionKey) : null
      }
      const apiKey = toApiCmsKey(sectionKey)
      const raw = await apiClient.get<unknown>(`/public/cms/${encodeURIComponent(apiKey)}`)
      if (!raw) return null
      return normalizeCmsSection(raw, sectionKey)
    },
  })
}

// ---------------------------------------------------------------------------
// Section 5: Public Enquiry Submission
// ---------------------------------------------------------------------------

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

export interface CreateEnquiryResult {
  id: string
  referenceNumber: string
  duplicateDetected?: boolean
}

export function mapEnquirySourceToApi(source: EnquirySource): string {
  switch (source) {
    case 'UNIVERSITY_KNOW_MORE':
      return 'UNIVERSITY_PAGE'
    case 'TALK_TO_CONSULTANT':
    case 'CONTACT_US':
      return 'WEBSITE'
    case 'DESTINATION_PAGE':
    case 'AI_SEARCH':
    case 'AI_CHATBOT':
    default:
      return source
  }
}

export function useSubmitEnquiry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateEnquiryPayload): Promise<CreateEnquiryResult> => {
      if (USE_MOCK_DB) {
        await delay(260)
        const duplicate = db.enquiries.find(
          (e) =>
            e.email.toLowerCase() === payload.email.toLowerCase() &&
            e.universityId === (payload.universityId ?? null) &&
            e.leadStatus !== 'Closed',
        )
        const referenceNumber = generateReferenceNumber()
        const id = `enq-${Date.now()}`
        db.enquiries.unshift({
          id,
          referenceNumber,
          studentUserId: null,
          fullName: payload.fullName.trim(),
          email: payload.email.trim(),
          phone: payload.phone.trim(),
          countryCode: payload.countryCode.trim(),
          destinationCountry: payload.destinationCountry.trim(),
          universityId: payload.universityId ?? null,
          universityName: payload.universityName ?? null,
          programmeInterest: payload.programmeInterest.trim(),
          studyLevel: payload.studyLevel.trim(),
          intake: payload.intake ?? null,
          message: payload.message.trim(),
          source: payload.source,
          leadStatus: 'New Lead',
          studentFacingStatus: 'Received — Pending Advisor Review',
          registrationStatus: 'Not Invited',
          assignedRepId: null,
          assignedRepName: null,
          consentGiven: payload.consentGiven,
          createdAt: new Date().toISOString(),
        })
        return { id, referenceNumber, duplicateDetected: Boolean(duplicate) }
      }

      const body: Record<string, unknown> = {
        fullName: payload.fullName.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        countryCode: payload.countryCode.trim(),
        destinationCountry: payload.destinationCountry.trim(),
        programmeInterest: payload.programmeInterest.trim(),
        studyLevel: payload.studyLevel.trim(),
        message: payload.message.trim(),
        source: mapEnquirySourceToApi(payload.source),
        consentGiven: payload.consentGiven,
      }

      const trimmedUniId = nonEmpty(payload.universityId)
      if (trimmedUniId) {
        body.universityId = trimmedUniId
      }

      const trimmedIntake = nonEmpty(payload.intake)
      if (trimmedIntake) {
        body.intake = trimmedIntake
      }

      const res = await apiClient.post<{ id: string; referenceNumber: string }>(
        '/public/enquiries',
        body,
      )
      return {
        id: res.id,
        referenceNumber: res.referenceNumber,
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm'] })
    },
  })
}

// ---------------------------------------------------------------------------
// Section 6: AI Deep Search & AI Chat
// ---------------------------------------------------------------------------

export interface AiDeepSearchProgramme {
  id: string
  courseName: string
  level?: string | null
  tuition?: string | null
  universityId?: string | null
}

export interface AiDeepSearchSource {
  title: string
  url: string
  retrievedAt: string
}

export interface AiDeepSearchResult {
  sessionId?: string
  searchMode?: string
  summary: string
  disclaimer: string
  cta?: Record<string, unknown> | string | null
  universities: University[]
  destinations: StudyDestination[]
  programmes: AiDeepSearchProgramme[]
  sources: AiDeepSearchSource[]
}

function normalizeAiProgramme(rawInput: unknown): AiDeepSearchProgramme {
  const raw = asRecord(rawInput)
  return {
    id: asString(raw.id, `prog-${Math.random().toString(36).slice(2, 8)}`),
    courseName: asString(raw.courseName),
    level: asNullableString(raw.level),
    tuition: asNullableString(raw.tuition),
    universityId: asNullableString(raw.universityId),
  }
}

function normalizeAiSearchSource(rawInput: unknown): AiDeepSearchSource {
  const raw = asRecord(rawInput)
  const url = nonEmpty(raw.url) ?? '/destinations'
  const title = nonEmpty(raw.title) ?? nonEmpty(raw.url) ?? 'FESHIA Source'
  const retrievedAt =
    nonEmpty(raw.retrievedAt) ??
    nonEmpty(raw.lastSyncedAt) ??
    new Date().toISOString()
  return { title, url, retrievedAt }
}

export function normalizeAiDeepSearchResponse(rawInput: unknown): AiDeepSearchResult {
  const raw = asRecord(rawInput)
  const matches = asRecord(raw.matches)

  const rawUniversities = Array.isArray(matches.universities)
    ? matches.universities
    : Array.isArray(raw.universities)
      ? raw.universities
      : []

  const rawDestinations = Array.isArray(matches.destinations)
    ? matches.destinations
    : []

  const rawProgrammes = Array.isArray(matches.programmes)
    ? matches.programmes
    : []

  const rawSources = Array.isArray(raw.sources) ? raw.sources : []

  const ctaRaw = raw.cta
  const cta =
    ctaRaw === null ||
    ctaRaw === undefined ||
    typeof ctaRaw === 'string' ||
    (typeof ctaRaw === 'object' && !Array.isArray(ctaRaw))
      ? (ctaRaw as Record<string, unknown> | string | null | undefined)
      : null

  return {
    sessionId: nonEmpty(raw.sessionId) ?? undefined,
    searchMode: nonEmpty(raw.searchMode) ?? undefined,
    summary: nonEmpty(raw.answer) ?? nonEmpty(raw.summary) ?? '',
    disclaimer: nonEmpty(raw.disclaimer) ?? DEFAULT_AI_DISCLAIMER,
    cta,
    universities: rawUniversities.map(normalizeUniversity),
    destinations: rawDestinations.map(normalizeDestination),
    programmes: rawProgrammes.map(normalizeAiProgramme),
    sources: rawSources.map(normalizeAiSearchSource),
  }
}

export function useAiDeepSearch() {
  return useMutation({
    mutationFn: async ({
      query,
      country,
      sessionId,
    }: {
      query: string
      country?: string
      sessionId?: string
    }): Promise<AiDeepSearchResult> => {
      const trimmedQuery = query.trim()

      if (USE_MOCK_DB) {
        await delay(450)
        const q = trimmedQuery.toLowerCase()
        const matched = db.universities.filter((u) => {
          const matchesCountry =
            !country ||
            country === 'ALL' ||
            u.country.toLowerCase().includes(country.toLowerCase())
          const matchesText =
            u.name.toLowerCase().includes(q) ||
            u.country.toLowerCase().includes(q) ||
            (u.overview ?? '').toLowerCase().includes(q) ||
            u.programmes.some((p) => p.courseName.toLowerCase().includes(q))
          return (
            matchesCountry &&
            (matchesText ||
              q
                .split(' ')
                .some((w) => w.length > 3 && u.country.toLowerCase().includes(w)))
          )
        })

        const results = (matched.length > 0 ? matched : db.universities.slice(0, 3)).map(
          normalizeUniversity,
        )

        return {
          sessionId: sessionId ?? `mock-search-${Date.now()}`,
          summary: `Based on cached institutional records and approved educational sources for "${trimmedQuery}", ${results.length} matching institutions were found. Key admission requirements typically include verified academic transcripts, English proficiency (IELTS/TOEFL or eligible WAEC waivers), and early financial/visa planning. Where exact tuition or deadlines are missing from public APIs, FESHIA marks them unavailable and recommends confirming with a consultant.`,
          disclaimer: db.settings.aiDisclaimerText || DEFAULT_AI_DISCLAIMER,
          universities: results,
          destinations: [],
          programmes: [],
          sources: results.map((u) => ({
            title: `${u.name} — Official Portal & ${u.sources[0]?.provider ?? 'Directory'}`,
            url: u.website ?? u.sources[0]?.sourceUrl ?? 'https://feshia.com',
            retrievedAt: u.sources[0]?.lastSyncedAt ?? new Date().toISOString(),
          })),
        }
      }

      const body: Record<string, unknown> = {
        query: trimmedQuery,
      }
      if (country && country !== 'ALL') {
        body.country = country
      }
      if (sessionId) {
        body.sessionId = sessionId
      }

      const raw = await apiClient.post<unknown>('/ai/deep-search', body)
      return normalizeAiDeepSearchResponse(raw)
    },
  })
}

export interface AiChatSource {
  label: string
  url: string
}

export interface AiChatResult {
  reply: string
  sessionId?: string
  sources?: AiChatSource[]
}

function buildMockAssistantReply(prompt: string): AiChatResult {
  const q = prompt.toLowerCase()
  if (q.includes('germany')) {
    return {
      reply:
        'Public universities in Germany (e.g. TU Munich, RWTH Aachen) generally charge €0–€300 semester contributions. You will need APS/uni-assist verification and a Blocked Account (€11,904/year) for your visa.',
      sources: [{ label: 'Germany Destination Guide', url: 'https://www.daad.de' }],
    }
  }
  if (q.includes('canada')) {
    return {
      reply:
        'Canadian study permits require a Letter of Acceptance (LOA) from a DLI, a Provincial Attestation Letter (PAL), and proof of living funds (CAD 20,635+ plus tuition).',
      sources: [{ label: 'IRCC Study Permit Overview', url: 'https://www.canada.ca' }],
    }
  }
  return {
    reply:
      'Many UK partner institutions (such as Coventry University and University of Portsmouth) accept WAEC/NECO English C6+ for eligible applicants. Speak with a FESHIA consultant to confirm current entry criteria for your target intake.',
    sources: [{ label: 'FESHIA Cached University Directory', url: 'https://feshia.com' }],
  }
}

export function normalizeAiChatResponse(rawInput: unknown): AiChatResult {
  const raw = asRecord(rawInput)
  const sources = Array.isArray(raw.sources)
    ? raw.sources.map((s) => {
        const sr = asRecord(s)
        const url = nonEmpty(sr.url) ?? '/destinations'
        const label =
          nonEmpty(sr.label) ?? nonEmpty(sr.title) ?? url
        return { label, url }
      })
    : undefined

  return {
    reply: nonEmpty(raw.reply) ?? nonEmpty(raw.response) ?? '',
    sessionId: nonEmpty(raw.sessionId) ?? undefined,
    sources,
  }
}

export function useAiChat() {
  return useMutation({
    mutationFn: async ({
      message,
      sessionId,
    }: {
      message: string
      sessionId?: string
    }): Promise<AiChatResult> => {
      const trimmedMessage = message.trim()

      if (USE_MOCK_DB) {
        await delay(250)
        const mock = buildMockAssistantReply(trimmedMessage)
        return {
          ...mock,
          sessionId: sessionId ?? `mock-chat-${Date.now()}`,
        }
      }

      const body: Record<string, unknown> = {
        message: trimmedMessage,
      }
      if (sessionId) {
        body.sessionId = sessionId
      }

      const raw = await apiClient.post<unknown>('/ai/chat', body)
      return normalizeAiChatResponse(raw)
    },
  })
}
