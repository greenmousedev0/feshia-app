import { create } from 'zustand'
import type { EnquirySource } from '@/api/types'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: { label: string; url: string }[]
  showConsultantCta?: boolean
}

export interface EnquiryContextPrefill {
  universityId?: string | null
  universityName?: string | null
  destinationCountry?: string
  programmeInterest?: string
  source: EnquirySource
}

interface UiState {
  isChatOpen: boolean
  chatMessages: ChatMessage[]
  enquiryModalOpen: boolean
  enquiryPrefill: EnquiryContextPrefill
  openChat: () => void
  closeChat: () => void
  toggleChat: () => void
  addChatMessage: (msg: ChatMessage) => void
  openEnquiryModal: (prefill?: Partial<EnquiryContextPrefill>) => void
  closeEnquiryModal: () => void
}

export const useUiStore = create<UiState>((set) => ({
  isChatOpen: false,
  chatMessages: [
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello! I am the FESHIA Study Abroad Assistant. Ask me about universities, study destinations (UK, USA, Canada, Germany, China, Russia), visa timelines, or scholarships. Note: AI guidance is informational and does not guarantee admission or visa approval.',
      showConsultantCta: false,
    },
  ],
  enquiryModalOpen: false,
  enquiryPrefill: {
    source: 'TALK_TO_CONSULTANT',
  },
  openChat: () => set({ isChatOpen: true }),
  closeChat: () => set({ isChatOpen: false }),
  toggleChat: () => set((s) => ({ isChatOpen: !s.isChatOpen })),
  addChatMessage: (msg) =>
    set((s) => ({ chatMessages: [...s.chatMessages, msg] })),
  openEnquiryModal: (prefill) =>
    set({
      enquiryModalOpen: true,
      enquiryPrefill: {
        source: prefill?.source ?? 'TALK_TO_CONSULTANT',
        universityId: prefill?.universityId ?? null,
        universityName: prefill?.universityName ?? null,
        destinationCountry: prefill?.destinationCountry ?? '',
        programmeInterest: prefill?.programmeInterest ?? '',
      },
    }),
  closeEnquiryModal: () => set({ enquiryModalOpen: false }),
}))
