import { useQuery } from '@tanstack/react-query';
import type { Category, Parish } from '@rentsource/shared';
import { api } from '@/lib/api';

const REFERENCE_STALE_TIME = 30 * 60 * 1000;

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<{ categories: Category[] }>('/categories')).categories,
    staleTime: REFERENCE_STALE_TIME,
  });
}

export function useParishes() {
  return useQuery({
    queryKey: ['parishes'],
    queryFn: async () => (await api.get<{ parishes: Parish[] }>('/parishes')).parishes,
    staleTime: REFERENCE_STALE_TIME,
  });
}
