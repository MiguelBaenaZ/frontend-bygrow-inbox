import { useQuery } from '@tanstack/react-query'

import { useLiveConnected } from '@/features/live/live-updates-context'
import { chatsApi, inboxApi } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { ChatDetailResponse, ChatSummary, TemplateInfo } from '@/types/api'

function visiblePollingInterval(milliseconds: number) {
  return () => (document.visibilityState === 'visible' ? milliseconds : false)
}

export function useChatsQuery() {
  const live = useLiveConnected()
  return useQuery<ChatSummary[]>({
    queryKey: queryKeys.chats,
    queryFn: async () => {
      const response = await chatsApi.list()
      return response.chats
    },
    // Con el canal de avisos conectado no se sondea ni se recarga al volver a la ventana.
    refetchInterval: live ? false : visiblePollingInterval(15_000),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: 5_000,
  })
}

export function useChatQuery(chatId: string | undefined) {
  const live = useLiveConnected()
  return useQuery<ChatDetailResponse>({
    queryKey: queryKeys.chat(chatId ?? ''),
    queryFn: () => chatsApi.get(chatId ?? ''),
    enabled: Boolean(chatId),
    refetchInterval: live ? false : visiblePollingInterval(8_000),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: 3_000,
  })
}

export function useTemplatesQuery(enabled: boolean) {
  return useQuery<TemplateInfo[]>({
    queryKey: queryKeys.templates,
    queryFn: async () => {
      const response = await inboxApi.listTemplates()
      return response.templates
    },
    enabled,
    staleTime: 5 * 60_000,
    retry: 1,
  })
}
