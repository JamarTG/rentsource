import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListingSummary } from '@rentsource/shared';
import { api } from '@/lib/api';
import { useCurrentUser } from '@/features/auth/hooks';

export const favouriteKeys = {
  all: ['favourites'] as const,
  ids: ['favourites', 'ids'] as const,
  list: ['favourites', 'list'] as const,
};

export function useFavouriteIds() {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: favouriteKeys.ids,
    queryFn: async () => new Set((await api.get<{ ids: number[] }>('/my/favourites/ids')).ids),
    enabled: Boolean(user),
    staleTime: 60_000,
  });
}

export function useFavourites() {
  return useQuery({
    queryKey: favouriteKeys.list,
    queryFn: async () => (await api.get<{ items: ListingSummary[] }>('/my/favourites')).items,
  });
}

export function useToggleFavourite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listingId, saved }: { listingId: number; saved: boolean }) =>
      saved
        ? api.put<void>(`/my/favourites/${listingId}`, {})
        : api.delete(`/my/favourites/${listingId}`),
    onMutate: async ({ listingId, saved }) => {
      await queryClient.cancelQueries({ queryKey: favouriteKeys.ids });
      const previous = queryClient.getQueryData<Set<number>>(favouriteKeys.ids);
      const next = new Set(previous);
      if (saved) next.add(listingId);
      else next.delete(listingId);
      queryClient.setQueryData(favouriteKeys.ids, next);
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(favouriteKeys.ids, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: favouriteKeys.all });
    },
  });
}
