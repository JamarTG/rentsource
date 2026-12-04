import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChatMessage, ConversationSummary, ConversationThread } from '@rentsource/shared';
import { api } from '@/lib/api';
import { useCurrentUser } from '@/features/auth/hooks';

export const messageKeys = {
  all: ['messages'] as const,
  list: ['messages', 'list'] as const,
  thread: (id: number) => ['messages', 'thread', id] as const,
  unread: ['messages', 'unread'] as const,
  forListing: (slug: string) => ['messages', 'listing', slug] as const,
};

export function useUnreadMessages(fast = false) {
  const { data: user } = useCurrentUser();
  const query = useQuery({
    queryKey: messageKeys.unread,
    queryFn: async () => (await api.get<{ unread: number }>('/my/conversations/unread')).unread,
    enabled: Boolean(user),
    refetchInterval: fast ? 5_000 : 20_000,
    refetchOnWindowFocus: true,
  });
  return { count: user ? (query.data ?? 0) : 0, loaded: query.isFetched };
}

export function useConversations() {
  return useQuery({
    queryKey: messageKeys.list,
    queryFn: async () =>
      (await api.get<{ items: ConversationSummary[] }>('/my/conversations')).items,
    refetchInterval: 8_000,
  });
}

export function useThread(id: number | null) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: messageKeys.thread(id ?? 0),
    enabled: id !== null,
    queryFn: async () => {
      const thread = await api.get<ConversationThread>(`/my/conversations/${id}`);
      queryClient.setQueryData<ConversationSummary[]>(messageKeys.list, (list) =>
        list?.map((c) => (c.id === id ? { ...c, unread: 0 } : c)),
      );
      void queryClient.invalidateQueries({ queryKey: messageKeys.unread });
      return thread;
    },
    // Stop asking once it fails (e.g. a chat this account isn't part of), instead of every 3s.
    refetchInterval: (query) => (query.state.status === 'error' ? false : 3_000),
  });
}

export function useSendMessage(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      api.post<{ message: ChatMessage }>(`/my/conversations/${id}/messages`, { body }),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: messageKeys.thread(id) });
      const pending: ChatMessage = {
        id: -Date.now(),
        kind: 'text',
        body,
        mine: true,
        createdAt: new Date().toISOString(),
        request: null,
        photo: null,
        deleted: false,
      };
      queryClient.setQueryData<ConversationThread>(messageKeys.thread(id), (thread) =>
        thread ? { ...thread, messages: [...thread.messages, pending] } : thread,
      );
      return { pendingId: pending.id };
    },
    onSuccess: ({ message }, _body, context) => {
      queryClient.setQueryData<ConversationThread>(messageKeys.thread(id), (thread) =>
        thread
          ? {
              ...thread,
              messages: thread.messages.map((m) => (m.id === context?.pendingId ? message : m)),
            }
          : thread,
      );
    },
    onError: (_error, _body, context) => {
      queryClient.setQueryData<ConversationThread>(messageKeys.thread(id), (thread) =>
        thread
          ? { ...thread, messages: thread.messages.filter((m) => m.id !== context?.pendingId) }
          : thread,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: messageKeys.list });
    },
  });
}

/** Sends a photo (with an optional caption) in a chat. */
export function useSendPhoto(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, caption }: { file: File; caption: string }) => {
      const form = new FormData();
      form.append('photo', file);
      if (caption) form.append('caption', caption);
      return api.upload<{ message: ChatMessage }>(`/my/conversations/${id}/photos`, form);
    },
    onSuccess: ({ message }) => {
      queryClient.setQueryData<ConversationThread>(messageKeys.thread(id), (thread) =>
        thread ? { ...thread, messages: [...thread.messages, message] } : thread,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: messageKeys.list });
    },
  });
}

/** Unsends one of your own messages (within 15 minutes). */
export function useUnsendMessage(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (messageId: number) =>
      api.delete(`/my/conversations/${id}/messages/${messageId}`),
    onSuccess: (_data, messageId) => {
      queryClient.setQueryData<ConversationThread>(messageKeys.thread(id), (thread) =>
        thread
          ? {
              ...thread,
              messages: thread.messages.map((m) =>
                m.id === messageId ? { ...m, body: '', photo: null, deleted: true } : m,
              ),
            }
          : thread,
      );
      void queryClient.invalidateQueries({ queryKey: messageKeys.list });
    },
  });
}

export function useListingConversation(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: messageKeys.forListing(slug),
    queryFn: async () =>
      (await api.get<{ id: number | null }>(`/listings/${encodeURIComponent(slug)}/conversation`))
        .id,
    enabled,
  });
}

export function useStartConversation(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      api.post<{ id: number }>(`/listings/${encodeURIComponent(slug)}/conversations`, { body }),
    onSuccess: ({ id }) => {
      queryClient.setQueryData(messageKeys.forListing(slug), id);
      void queryClient.invalidateQueries({ queryKey: messageKeys.list });
    },
  });
}
