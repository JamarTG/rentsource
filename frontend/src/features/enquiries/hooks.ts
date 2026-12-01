import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EnquiryInput, EnquiryStatus, ReceivedEnquiry, SentEnquiry } from '@rentsource/shared';
import { api } from '@/lib/api';
import { useCurrentUser } from '@/features/auth/hooks';

export const enquiryKeys = {
  all: ['enquiries'] as const,
  received: (status?: EnquiryStatus) => ['enquiries', 'received', status ?? 'all'] as const,
  sent: ['enquiries', 'sent'] as const,
  summary: ['enquiries', 'summary'] as const,
};

/** Number of new (unhandled) requests for the signed-in owner, and whether it has loaded yet. */
export function useNewRequestSummary() {
  const { data: user } = useCurrentUser();
  const query = useQuery({
    queryKey: enquiryKeys.summary,
    queryFn: async () =>
      (await api.get<{ newReceived: number }>('/my/enquiries/summary')).newReceived,
    enabled: Boolean(user),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  return { count: user ? (query.data ?? 0) : 0, loaded: query.isFetched };
}

/** Number of new requests, for badges. 0 while loading or signed out. */
export function useNewRequestCount() {
  return useNewRequestSummary().count;
}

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

export function useUpdateEnquiryStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: EnquiryStatus }) =>
      api.patch<void>(`/my/enquiries/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: enquiryKeys.all }),
  });
}
