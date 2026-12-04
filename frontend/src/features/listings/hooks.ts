import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type {
  ListingContact,
  ListingDetail,
  ListingSearchResults,
  ListingSummary,
} from '@rentsource/shared';
import { api } from '@/lib/api';

export const listingKeys = {
  all: ['listings'] as const,
  search: (query: string) => ['listings', 'search', query] as const,
  detail: (slug: string) => ['listings', 'detail', slug] as const,
  contact: (slug: string) => ['listings', 'contact', slug] as const,
  similar: (slug: string) => ['listings', 'similar', slug] as const,
};

/** `query` is the URL query string (without "?"), so results are cached per filter combination. */
export function useListingSearch(query: string) {
  return useQuery({
    queryKey: listingKeys.search(query),
    queryFn: () => api.get<ListingSearchResults>(`/listings${query ? `?${query}` : ''}`),
    placeholderData: keepPreviousData, // keep showing old results while new filters load
  });
}

export function useListing(slug: string) {
  return useQuery({
    queryKey: listingKeys.detail(slug),
    queryFn: () =>
      api.get<{ listing: ListingDetail; similar: ListingSummary[] }>(
        `/listings/${encodeURIComponent(slug)}`,
      ),
  });
}

/** Live listings like one that's no longer available, for its "no longer available" page. */
export function useSimilarToGone(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: listingKeys.similar(slug),
    queryFn: async () =>
      (await api.get<{ items: ListingSummary[] }>(`/listings/${encodeURIComponent(slug)}/similar`))
        .items,
    enabled,
  });
}

export function useListingContact(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: listingKeys.contact(slug),
    queryFn: async () =>
      (await api.get<{ contact: ListingContact }>(`/listings/${encodeURIComponent(slug)}/contact`))
        .contact,
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}
