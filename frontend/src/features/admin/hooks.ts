import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminListing, ListingStatus, Paginated } from '@rentsource/shared';
import { api } from '@/lib/api';
import { listingKeys } from '@/features/listings/hooks';

export function useAdminListings(status: ListingStatus, page: number) {
  return useQuery({
    queryKey: ['admin', 'listings', status, page],
    queryFn: () =>
      api.get<Paginated<AdminListing>>(`/admin/listings?status=${status}&page=${page}`),
    placeholderData: keepPreviousData,
  });
}

type Decision =
  { action: 'approve' | 'reinstate' } | { action: 'reject' | 'suspend'; reason: string };

export function useModerate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: Decision }) =>
      api.post<{ listing: AdminListing }>(
        `/admin/listings/${id}/${decision.action}`,
        'reason' in decision ? { reason: decision.reason } : {},
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'listings'] });
      void queryClient.invalidateQueries({ queryKey: listingKeys.all });
    },
  });
}
