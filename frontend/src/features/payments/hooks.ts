import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CheckoutResult,
  ListingPackage,
  Order,
  PackageInput,
  PackageUpdate,
  TestCheckout,
} from '@rentsource/shared';
import { api } from '@/lib/api';
import { listingKeys } from '@/features/listings/hooks';
import { myListingKeys } from '@/features/my-listings/hooks';

/** Whether online payments are switched on. Paid extras (Featured, Boost) only show when true. */
export function usePaymentsEnabled(): boolean {
  const { data } = useQuery({
    queryKey: ['payments', 'status'],
    queryFn: () => api.get<{ enabled: boolean }>('/payments/status'),
    staleTime: 5 * 60 * 1000,
  });
  return data?.enabled ?? false;
}

export function usePackages() {
  return useQuery({
    queryKey: ['packages'],
    queryFn: async () => (await api.get<{ packages: ListingPackage[] }>('/packages')).packages,
  });
}

export function useAdminPackages() {
  return useQuery({
    queryKey: ['admin', 'packages'],
    queryFn: async () =>
      (await api.get<{ packages: ListingPackage[] }>('/admin/packages')).packages,
  });
}

function usePackageMutation<TVars>(request: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'packages'] });
      void queryClient.invalidateQueries({ queryKey: ['packages'] });
    },
  });
}

export function useCreatePackage() {
  return usePackageMutation((input: PackageInput) => api.post('/admin/packages', input));
}

export function useUpdatePackage() {
  return usePackageMutation(({ id, ...input }: PackageUpdate & { id: number }) =>
    api.patch(`/admin/packages/${id}`, input),
  );
}

export function useCheckout(listingId: number) {
  return useMutation({
    mutationFn: (packageIds: number[]) =>
      api.post<CheckoutResult>(`/my/listings/${listingId}/checkout`, { packageIds }),
  });
}

export function useOrder(id: number) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['orders', id],
    queryFn: async () => {
      const { order } = await api.get<{ order: Order }>(`/my/orders/${id}`);
      if (order.status === 'paid') {
        void queryClient.invalidateQueries({ queryKey: myListingKeys.all });
        void queryClient.invalidateQueries({ queryKey: listingKeys.all });
      }
      return order;
    },
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? 2000 : false),
  });
}

export function useTestCheckout(reference: string) {
  return useQuery({
    queryKey: ['test-checkout', reference],
    queryFn: () => api.get<TestCheckout>(`/payments/test/${reference}`),
  });
}

export function useCompleteTestPayment(reference: string) {
  return useMutation({
    mutationFn: (outcome: 'success' | 'decline') =>
      api.post<{ orderId: number }>(`/payments/test/${reference}`, { outcome }),
  });
}
