import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminVerification,
  MyVerification,
  VerificationApplication,
  VerificationOffer,
  VerificationStatus,
} from '@rentsource/shared';
import { api } from '@/lib/api';

const keys = {
  mine: ['verification', 'mine'] as const,
  admin: (status: VerificationStatus) => ['admin', 'verifications', status] as const,
};

/** This account's latest verification request, and the current price (null = not offered). */
export function useMyVerification(enabled = true) {
  return useQuery({
    queryKey: keys.mine,
    queryFn: () =>
      api.get<{ verification: MyVerification | null; offer: VerificationOffer | null }>(
        '/account/verification',
      ),
    enabled,
  });
}

export function useApplyForVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: VerificationApplication) =>
      api.post<{ verification: MyVerification }>('/account/verification', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.mine }),
  });
}

export function useAdminVerifications(status: VerificationStatus) {
  return useQuery({
    queryKey: keys.admin(status),
    queryFn: async () =>
      (await api.get<{ items: AdminVerification[] }>(`/admin/verifications?status=${status}`))
        .items,
  });
}

function useAdminDecision<TVars>(request: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });
}

export function useApproveVerification() {
  return useAdminDecision(({ id, paymentNote }: { id: number; paymentNote: string }) =>
    api.post(`/admin/verifications/${id}/approve`, { paymentNote }),
  );
}

/** Rejects a pending request, or revokes an approved one. */
export function useDeclineVerification() {
  return useAdminDecision(({ id, reason }: { id: number; reason: string }) =>
    api.post(`/admin/verifications/${id}/decline`, { reason }),
  );
}
