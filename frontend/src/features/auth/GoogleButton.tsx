import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { pressable } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { safeRedirect } from '@/lib/forms';
import { useAuthConfig, useGoogleSignIn } from './hooks';

/** The part of Google's sign-in script we use: the popup that hands back a one-time code. */
interface CodeClient {
  requestCode(): void;
}

interface GoogleIdentity {
  accounts: {
    oauth2: {
      initCodeClient(options: {
        client_id: string;
        scope: string;
        ux_mode: 'popup';
        select_account?: boolean;
        callback: (response: { code?: string; error?: string }) => void;
        error_callback?: (error: { type: string }) => void;
      }): CodeClient;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';
let scriptLoading: Promise<void> | null = null;

/** Loads Google's sign-in script once, only on pages that show the button. */
function loadGoogleScript(): Promise<void> {
  scriptLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoading = null;
      reject(new Error('Google sign-in could not load'));
    };
    document.head.appendChild(script);
  });
  return scriptLoading;
}

/** Google's four-colour "G", as their brand guidelines require on sign-in buttons. */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/**
 * Google's sign-in button colours (their brand guidelines): white with a grey border in light
 * mode, near-black with a light border in dark mode. Flat, like the form fields beside it;
 * the site's rounded shape and font.
 */
const GOOGLE_BUTTON = `inline-flex h-12 w-full select-none items-center justify-center gap-3 rounded-full border px-6 text-base font-medium ${pressable} border-[#747775] bg-white text-[#1F1F1F] hover:bg-[#F7F8F8] dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#1E1F20] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-default disabled:opacity-60`;

/**
 * "Continue with Google", drawn in the site's own style. Opens Google's sign-in popup; the
 * one-time code it returns goes to the server, which checks it with Google. Then signs in,
 * links an existing account with the same email, or creates a confirmed account, and goes on
 * to `?next=` (or home; staff to their overview). Hidden until the server has Google set up.
 */
export function GoogleButton({
  text = 'continue_with',
}: {
  text?: 'continue_with' | 'signup_with';
}) {
  const { data: config } = useAuthConfig();
  const google = useGoogleSignIn();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const codeClient = useRef<CodeClient | null>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const clientId = config?.googleClientId;

  // Kept in a ref so Google's callback always uses the latest navigate/params.
  const onCode = useRef<(code: string) => void>(() => {});
  onCode.current = (code) =>
    google.mutate(code, {
      onSuccess: ({ user, isNew }) =>
        navigate(
          user.role === 'admin' && !params.get('next')
            ? '/admin'
            : safeRedirect(params.get('next'), isNew ? '/welcome' : '/'),
          { replace: true },
        ),
    });

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !window.google) return;
        codeClient.current = window.google.accounts.oauth2.initCodeClient({
          client_id: clientId,
          scope: 'openid email profile',
          ux_mode: 'popup',
          // Lets people with several Google accounts pick the right one.
          select_account: true,
          callback: ({ code }) => code && onCode.current(code),
          // Closing the popup isn't an error worth showing.
          error_callback: ({ type }) => type !== 'popup_closed' && setLoadError(true),
        });
        setReady(true);
      })
      .catch(() => setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (!clientId) return null;

  return (
    <div className="space-y-3">
      {google.error && <Alert tone="error">{google.error.message}</Alert>}
      {loadError && (
        <Alert tone="error">
          Google sign-in couldn't open. Check your connection and try again.
        </Alert>
      )}
      <button
        type="button"
        className={GOOGLE_BUTTON}
        // Called straight from the click, so browsers don't block Google's popup.
        onClick={() => codeClient.current?.requestCode()}
        disabled={!ready || google.isPending}
        aria-busy={google.isPending || undefined}
      >
        {google.isPending ? <Spinner className="size-5" /> : <GoogleLogo />}
        {text === 'signup_with' ? 'Sign up with Google' : 'Continue with Google'}
      </button>
      <div className="flex items-center gap-3 text-xs text-subtle">
        <span className="h-px flex-1 bg-line" />
        or with email
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
