import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ContactSettings,
  AvailabilityStatus,
  ContactSettingsInput,
  ListingInput,
  OwnerListing,
} from '@rentsource/shared';
import { api } from '@/lib/api';
import { listingKeys } from '@/features/listings/hooks';

export const myListingKeys = {
  all: ['my-listings'] as const,
  one: (id: number) => ['my-listings', id] as const,
};

type ListingResponse = { listing: OwnerListing };

export function useMyListings() {
  return useQuery({
    queryKey: myListingKeys.all,
    queryFn: async () => (await api.get<{ items: OwnerListing[] }>('/my/listings')).items,
  });
}

export function useMyListing(id: number) {
  return useQuery({
    queryKey: myListingKeys.one(id),
    queryFn: async () => (await api.get<ListingResponse>(`/my/listings/${id}`)).listing,
  });
}

/** After any change, store the fresh listing and refresh lists that may include it. */
function useListingMutation<TVars>(request: (vars: TVars) => Promise<ListingResponse>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: ({ listing }) => {
      queryClient.setQueryData(myListingKeys.one(listing.id), listing);
      void queryClient.invalidateQueries({ queryKey: myListingKeys.all, exact: true });
      void queryClient.invalidateQueries({ queryKey: listingKeys.all });
    },
  });
}

export function useCreateListing() {
  return useListingMutation((input: ListingInput) =>
    api.post<ListingResponse>('/my/listings', input),
  );
}

/** `sendToReview`: the owner chose to send a flagged edit for a person to check. */
const reviewQuery = (sendToReview?: boolean) => (sendToReview ? '?sendToReview=1' : '');

export function useUpdateListing(id: number) {
  return useListingMutation(
    ({ input, sendToReview }: { input: ListingInput; sendToReview?: boolean }) =>
      api.put<ListingResponse>(`/my/listings/${id}${reviewQuery(sendToReview)}`, input),
  );
}

/** Submits a draft. Clean listings go live; flagged ones fail with `auto_flagged` unless sent anyway. */
export function useSubmitListing(id: number) {
  return useListingMutation((sendToReview: boolean) =>
    api.post<ListingResponse>(`/my/listings/${id}/submit${reviewQuery(sendToReview)}`),
  );
}

export function useListingAction(id: number) {
  return useListingMutation((action: 'submit' | 'pause' | 'resume' | 'renew') =>
    api.post<ListingResponse>(`/my/listings/${id}/${action}`),
  );
}

export function useUploadPhoto(id: number) {
  return useListingMutation((file: File) => {
    const form = new FormData();
    form.append('photo', file);
    return api.upload<ListingResponse>(`/my/listings/${id}/photos`, form);
  });
}

export function useDeletePhoto(id: number) {
  return useListingMutation((photoId: number) =>
    api.delete<ListingResponse>(`/my/listings/${id}/photos/${photoId}`),
  );
}

export function useReorderPhotos(id: number) {
  return useListingMutation((photoIds: number[]) =>
    api.put<ListingResponse>(`/my/listings/${id}/photos/order`, { photoIds }),
  );
}

export function useDeleteListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/my/listings/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myListingKeys.all }),
  });
}

export function useContactSettings() {
  return useQuery({
    queryKey: ['account', 'contact'],
    queryFn: async () => (await api.get<{ contact: ContactSettings }>('/account/contact')).contact,
  });
}

export function useSaveContactSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ContactSettingsInput) =>
      api.put<{ contact: ContactSettings }>('/account/contact', input),
    onSuccess: ({ contact }) => {
      queryClient.setQueryData(['account', 'contact'], contact);
      void queryClient.invalidateQueries({ queryKey: ['listings', 'contact'] });
    },
  });
}

export function useSetAvailability(id: number) {
  return useListingMutation((availabilityStatus: AvailabilityStatus) =>
    api.post<ListingResponse>(`/my/listings/${id}/availability`, { availabilityStatus }),
  );
}
