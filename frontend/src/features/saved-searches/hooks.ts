import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SavedSearch } from '@rentsource/shared';
import { api } from '@/lib/api';
import { useCurrentUser } from '@/features/auth/hooks';

const key = ['saved-searches'] as const;

export function useSavedSearches() {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: key,
    queryFn: async () => (await api.get<{ items: SavedSearch[] }>('/my/saved-searches')).items,
    enabled: Boolean(user),
  });
}

function useSavedSearchMutation<TVars>(request: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

export function useSaveSearch() {
  return useSavedSearchMutation((query: Record<string, string>) =>
    api.post<{ savedSearch: SavedSearch }>('/my/saved-searches', { query }),
  );
}

export function useToggleSearchAlerts() {
  return useSavedSearchMutation(({ id, emailAlerts }: { id: number; emailAlerts: boolean }) =>
    api.patch(`/my/saved-searches/${id}`, { emailAlerts }),
  );
}

export function useDeleteSavedSearch() {
  return useSavedSearchMutation((id: number) => api.delete(`/my/saved-searches/${id}`));
}

export function sameQuery(a: Record<string, string>, b: Record<string, string>): boolean {
  const norm = (q: Record<string, string>) =>
    JSON.stringify(
      Object.entries(q)
        .filter(([, v]) => v)
        .sort(([x], [y]) => x.localeCompare(y)),
    );
  return norm(a) === norm(b);
}
