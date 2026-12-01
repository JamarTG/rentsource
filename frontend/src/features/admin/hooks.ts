import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminListing,
  AdminOverview,
  AdminUserDetail,
  AdminUserSummary,
  GrantPromotionInput,
  ListingStatus,
  Paginated,
} from '@rentsource/shared';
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

function useAdminMutation<TVars>(request: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'listings'] });
      void queryClient.invalidateQueries({ queryKey: listingKeys.all });
    },
  });
}

export function useGrantPromotion(listingId: number) {
  return useAdminMutation((input: GrantPromotionInput) =>
    api.post(`/admin/listings/${listingId}/promotions`, input),
  );
}

export function useEndPromotion() {
  return useAdminMutation((promotionId: number) => api.delete(`/admin/promotions/${promotionId}`));
}

export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => api.get<AdminOverview>('/admin/overview'),
    refetchInterval: 60_000,
  });
}

export function useAdminUsers(query: { q: string; status: string; page: number }) {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.status) params.set('status', query.status);
  params.set('page', String(query.page));
  return useQuery({
    queryKey: ['admin', 'users', query],
    queryFn: () => api.get<Paginated<AdminUserSummary>>(`/admin/users?${params}`),
    placeholderData: keepPreviousData,
  });
}

export function useAdminUser(id: number) {
  return useQuery({
    queryKey: ['admin', 'user', id],
    queryFn: async () => (await api.get<{ user: AdminUserDetail }>(`/admin/users/${id}`)).user,
  });
}

function useUserAction<TVars>(request: (vars: TVars) => Promise<{ user: AdminUserDetail }>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: ({ user }) => {
      queryClient.setQueryData(['admin', 'user', user.id], user);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'listings'] });
      void queryClient.invalidateQueries({ queryKey: listingKeys.all });
    },
  });
}

export function useBanUser() {
  return useUserAction(({ id, reason }: { id: number; reason: string }) =>
    api.post<{ user: AdminUserDetail }>(`/admin/users/${id}/ban`, { reason }),
  );
}

export function useUnbanUser() {
  return useUserAction((id: number) =>
    api.post<{ user: AdminUserDetail }>(`/admin/users/${id}/unban`),
  );
}

export function useConfirmUserEmail() {
  return useUserAction((id: number) =>
    api.post<{ user: AdminUserDetail }>(`/admin/users/${id}/confirm-email`),
  );
}
