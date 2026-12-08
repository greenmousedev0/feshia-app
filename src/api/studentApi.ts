import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { db } from './mockDb'
import type { Appointment, BlogPost, StudentProfile } from './types'

const delay = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms))

export const studentKeys = {
  dashboard: (userId: string) => ['student', 'dashboard', userId] as const,
  profile: (userId: string) => ['student', 'profile', userId] as const,
  enquiries: (userId: string) => ['student', 'enquiries', userId] as const,
  enquiry: (userId: string, id: string) => ['student', 'enquiry', userId, id] as const,
  appointments: (userId: string) => ['student', 'appointments', userId] as const,
  slots: ['student', 'appointment-slots'] as const,
  blogs: (userId: string) => ['student', 'blogs', userId] as const,
}

export function useStudentDashboard(userId: string) {
  return useQuery({
    queryKey: studentKeys.dashboard(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      await delay()
      const enquiries = db.enquiries.filter((e) => e.studentUserId === userId)
      const appointments = db.appointments.filter((a) => a.studentId === userId)
      const blogs = db.blogs.filter((b) => b.authorId === userId)
      const notifications = db.notifications.filter(
        (n) => n.recipientRole === 'REGISTERED_STUDENT',
      )
      return { enquiries, appointments, blogs, notifications }
    },
  })
}

export function useStudentProfile(userId: string) {
  return useQuery({
    queryKey: studentKeys.profile(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      await delay()
      const user = db.users.find((u) => u.id === userId)
      const profile = db.studentProfiles.find((p) => p.userId === userId)
      return { user, profile }
    },
  })
}

export function useUpdateStudentProfile(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      payload: Partial<Pick<StudentProfile, 'educationLevel' | 'studyInterest' | 'preferredDestinations'>> & {
        name?: string
        phone?: string
      },
    ) => {
      await delay(200)
      const user = db.users.find((u) => u.id === userId)
      if (user) {
        if (payload.name) user.name = payload.name
        if (payload.phone) user.phone = payload.phone
      }
      let profile = db.studentProfiles.find((p) => p.userId === userId)
      if (!profile) {
        profile = {
          id: `prof-${Date.now()}`,
          userId,
          educationLevel: payload.educationLevel ?? '',
          studyInterest: payload.studyInterest ?? '',
          preferredDestinations: payload.preferredDestinations ?? [],
        }
        db.studentProfiles.push(profile)
      } else {
        if (payload.educationLevel !== undefined) profile.educationLevel = payload.educationLevel
        if (payload.studyInterest !== undefined) profile.studyInterest = payload.studyInterest
        if (payload.preferredDestinations !== undefined) {
          profile.preferredDestinations = payload.preferredDestinations
        }
      }
      return { user, profile }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.profile(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
    },
  })
}

export function useStudentEnquiries(userId: string) {
  return useQuery({
    queryKey: studentKeys.enquiries(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      await delay()
      return db.enquiries.filter((e) => e.studentUserId === userId)
    },
  })
}

export function useStudentEnquiryDetail(userId: string, enquiryId: string) {
  return useQuery({
    queryKey: studentKeys.enquiry(userId, enquiryId),
    enabled: Boolean(userId && enquiryId),
    queryFn: async () => {
      await delay()
      const enquiry = db.enquiries.find(
        (e) => e.id === enquiryId && e.studentUserId === userId,
      )
      if (!enquiry) throw new Error('Enquiry not found or access denied')
      // BR-016: Never expose internal administrative notes to students
      const publicActivities = db.activities.filter(
        (a) => a.enquiryId === enquiryId && !a.isInternal,
      )
      return { enquiry, activities: publicActivities }
    },
  })
}

export function usePostStudentFollowUp(userId: string, enquiryId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (message: string) => {
      await delay(200)
      const activity = {
        id: `act-${Date.now()}`,
        enquiryId,
        adminId: null,
        adminName: null,
        studentId: userId,
        type: 'STUDENT_FOLLOWUP' as const,
        notes: message,
        isInternal: false,
        followUpAt: null,
        createdAt: new Date().toISOString(),
      }
      db.activities.push(activity)
      return activity
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.enquiry(userId, enquiryId) })
    },
  })
}

export function useAppointmentSlots() {
  return useQuery({
    queryKey: studentKeys.slots,
    queryFn: async () => {
      await delay(120)
      const allSlots = [
        '2026-12-14T10:00:00Z',
        '2026-12-14T14:00:00Z',
        '2026-12-15T11:00:00Z',
        '2026-12-16T15:30:00Z',
        '2026-12-17T09:30:00Z',
        '2026-12-18T14:00:00Z',
      ]
      const booked = new Set(
        db.appointments.filter((a) => a.status !== 'CANCELLED').map((a) => a.scheduledAt),
      )
      return allSlots.map((iso) => ({
        iso,
        available: !booked.has(iso),
      }))
    },
  })
}

export function useStudentAppointments(userId: string) {
  return useQuery({
    queryKey: studentKeys.appointments(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      await delay()
      return db.appointments.filter((a) => a.studentId === userId)
    },
  })
}

export function useBookAppointment(userId: string, studentName: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      scheduledAt: string
      type: Appointment['type']
      notes: string
    }) => {
      await delay(220)
      const conflict = db.appointments.find(
        (a) => a.scheduledAt === payload.scheduledAt && a.status !== 'CANCELLED',
      )
      if (conflict) throw new Error('This slot is no longer available.')
      const apt: Appointment = {
        id: `apt-${Date.now()}`,
        studentId: userId,
        studentName,
        adminId: null,
        adminName: null,
        scheduledAt: payload.scheduledAt,
        type: payload.type,
        notes: payload.notes,
        status: 'PENDING',
      }
      db.appointments.unshift(apt)
      return apt
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.appointments(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.slots })
      queryClient.invalidateQueries({ queryKey: studentKeys.dashboard(userId) })
    },
  })
}

export function useCancelAppointment(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (appointmentId: string) => {
      await delay(180)
      const apt = db.appointments.find(
        (a) => a.id === appointmentId && a.studentId === userId,
      )
      if (!apt) throw new Error('Appointment not found')
      apt.status = 'CANCELLED'
      return apt
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.appointments(userId) })
      queryClient.invalidateQueries({ queryKey: studentKeys.slots })
    },
  })
}

export function useStudentBlogs(userId: string) {
  return useQuery({
    queryKey: studentKeys.blogs(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      await delay()
      return db.blogs.filter((b) => b.authorId === userId)
    },
  })
}

export function useCreateStudentBlog(userId: string, authorName: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      title: string
      category: string
      excerpt: string
      content: string
      submitForReview: boolean
    }) => {
      await delay(240)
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
          'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?auto=format&fit=crop&w=1000&q=80',
        authorId: userId,
        authorName,
        authorType: 'STUDENT',
        category: payload.category,
        status: payload.submitForReview ? 'PENDING_REVIEW' : 'DRAFT',
        publishedAt: null,
      }
      db.blogs.unshift(post)
      return post
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.blogs(userId) })
      queryClient.invalidateQueries({ queryKey: ['cms', 'blogs'] })
    },
  })
}
