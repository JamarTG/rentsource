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
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: listingKeys.all });
    },
  });
}

/** One listing as moderators see it (owner, status, promotions), for the listing page. */
export function useAdminListing(id: number, enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'listing', id],
    queryFn: async () =>
      (await api.get<{ listing: AdminListing }>(`/admin/listings/${id}`)).listing,
    enabled,
  });
}

/** What's waiting for staff, for the count bubbles in the top bar. */
export function useAdminQueue(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => api.get<AdminOverview>('/admin/overview'),
    refetchInterval: 60_000,
    enabled,
  });
  return {
    pendingListings: data?.listings.pending_review ?? 0,
    openReports: data?.openReports ?? 0,
    pendingVerifications: data?.pendingVerifications ?? 0,
  };
}

function useAdminMutation<TVars>(request: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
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

/** The staff chat with this user, if one exists (null otherwise). */
export function useStaffConversation(userId: number) {
  return useQuery({
    queryKey: ['admin', 'staff-conversation', userId],
    queryFn: async () =>
      (await api.get<{ id: number | null }>(`/admin/users/${userId}/conversation`)).id,
  });
}

/** Sends a message to a user as the JARentSource team; returns the chat id. */
export function useMessageUser(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) =>
      (await api.post<{ id: number }>(`/admin/users/${userId}/messages`, { body })).id,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'staff-conversation', userId] });
      void queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });
}
