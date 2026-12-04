import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ChangePasswordInput,
  DeleteAccountInput,
  CurrentUser,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from '@rentsource/shared';
import { api } from '@/lib/api';
import { clearAllDrafts } from '@/lib/draftStore';

export const currentUserKey = ['auth', 'me'] as const;

type UserResponse = { user: CurrentUser };

export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserKey,
    queryFn: async () => (await api.get<{ user: CurrentUser | null }>('/auth/me')).user,
    staleTime: 5 * 60 * 1000,
  });
}

/** True for staff accounts. Admins get the staff view: no renting, listing or saving. */
export function useIsAdmin() {
  const { data: user } = useCurrentUser();
  return user?.role === 'admin';
}

/** Stores the user returned by a mutation as the current user. */
function useSetCurrentUser() {
  const queryClient = useQueryClient();
  return (user: CurrentUser | null) => queryClient.setQueryData(currentUserKey, user);
}

export function useLogin() {
  const setUser = useSetCurrentUser();
  return useMutation({
    mutationFn: (input: LoginInput) => api.post<UserResponse>('/auth/login', input),
    onSuccess: ({ user }) => setUser(user),
  });
}

/** Whether "Continue with Google" is switched on (the server has a Google client ID). */
export function useAuthConfig() {
  return useQuery({
    queryKey: ['auth', 'config'],
    queryFn: () => api.get<{ googleClientId: string | null }>('/auth/config'),
    staleTime: Infinity,
  });
}

/** Signs in (or up) with the credential Google's button returns. */
export function useGoogleSignIn() {
  const setUser = useSetCurrentUser();
  return useMutation({
    mutationFn: (code: string) =>
      api.post<UserResponse & { isNew: boolean }>('/auth/google', { code }),
    onSuccess: ({ user }) => setUser(user),
  });
}

export function useRegister() {
  const setUser = useSetCurrentUser();
  return useMutation({
    mutationFn: (input: RegisterInput) => api.post<UserResponse>('/auth/register', input),
    onSuccess: ({ user }) => setUser(user),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSettled: () => {
      // Drop every cached response and saved draft that might belong to the previous user.
      queryClient.clear();
      void clearAllDrafts();
      queryClient.setQueryData(currentUserKey, null);
    },
  });
}

export function useVerifyEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => api.post('/auth/verify-email', { token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: currentUserKey }),
  });
}

export function useResendVerification() {
  return useMutation({ mutationFn: () => api.post('/auth/resend-verification') });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (input: ForgotPasswordInput) => api.post('/auth/forgot-password', input),
  });
}

export function useResetPassword() {
  const setUser = useSetCurrentUser();
  return useMutation({
    mutationFn: (input: ResetPasswordInput) => api.post('/auth/reset-password', input),
    onSuccess: () => setUser(null), // all sessions are ended by a reset
  });
}

export function useUpdateProfile() {
  const setUser = useSetCurrentUser();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) => api.patch<UserResponse>('/account', input),
    onSuccess: ({ user }) => setUser(user),
  });
}

/** Erases the account, then drops everything cached for it, as signing out does. */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DeleteAccountInput) => api.post('/account/delete', input),
    onSuccess: () => {
      queryClient.clear();
      void clearAllDrafts();
      queryClient.setQueryData(currentUserKey, null);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: ChangePasswordInput) => api.post('/account/password', input),
  });
}
