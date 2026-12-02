import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EnquiryInput, EnquiryStatus, ReceivedEnquiry, SentEnquiry } from '@rentsource/shared';
import { api } from '@/lib/api';

export const enquiryKeys = {
  all: ['enquiries'] as const,
  received: (status?: EnquiryStatus) => ['enquiries', 'received', status ?? 'all'] as const,
  sent: ['enquiries', 'sent'] as const,
};

export function useReceivedEnquiries(status?: EnquiryStatus) {
  return useQuery({
    queryKey: enquiryKeys.received(status),
    queryFn: async () =>
      (
        await api.get<{ items: ReceivedEnquiry[] }>(
          `/my/enquiries/received${status ? `?status=${status}` : ''}`,
        )
      ).items,
  });
}

export function useSentEnquiries() {
  return useQuery({
    queryKey: enquiryKeys.sent,
    queryFn: async () => (await api.get<{ items: SentEnquiry[] }>('/my/enquiries/sent')).items,
  });
}

export function useSendEnquiry(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EnquiryInput) =>
      api.post<{ id: number }>(`/listings/${encodeURIComponent(slug)}/enquiries`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: enquiryKeys.all }),
  });
}

export function useMarkRequestsSeen() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/my/enquiries/received/seen'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: enquiryKeys.all }),
  });
}
