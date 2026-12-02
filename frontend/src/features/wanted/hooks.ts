import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { WantedInput, WantedPost, WantedSearchResults } from '@rentsource/shared';
import { api } from '@/lib/api';
import { messageKeys } from '@/features/messages/hooks';

export function useWantedList(query: string) {
  return useQuery({
    queryKey: ['wanted', 'list', query],
    queryFn: () => api.get<WantedSearchResults>(`/wanted${query ? `?${query}` : ''}`),
    placeholderData: keepPreviousData,
  });
}

export function useWantedPost(id: number) {
  return useQuery({
    queryKey: ['wanted', 'post', id],
    queryFn: async () => (await api.get<{ post: WantedPost }>(`/wanted/${id}`)).post,
  });
}

export function useCreateWanted() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: WantedInput) => api.post<{ post: WantedPost }>('/my/wanted', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wanted'] }),
  });
}

export function useCloseWanted(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ post: WantedPost }>(`/my/wanted/${id}/close`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wanted'] }),
  });
}

export function useRemoveWanted(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post(`/admin/wanted/${id}/remove`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wanted'] }),
  });
}

export function useWantedConversation(id: number, enabled: boolean) {
  return useQuery({
    queryKey: ['wanted', 'conversation', id],
    queryFn: async () => (await api.get<{ id: number | null }>(`/wanted/${id}/conversation`)).id,
    enabled,
  });
}

export function useReplyToWanted(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.post<{ id: number }>(`/wanted/${id}/conversations`, { body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['wanted'] });
      void queryClient.invalidateQueries({ queryKey: messageKeys.all });
    },
  });
}
