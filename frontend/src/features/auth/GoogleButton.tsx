import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { safeRedirect } from '@/lib/forms';
import { useAuthConfig, useGoogleSignIn } from './hooks';

/** The bits of Google's sign-in script we use. */
interface GoogleIdentity {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: { credential: string }) => void;
        ux_mode?: 'popup';
      }): void;
      renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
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

/**
 * "Continue with Google". Hidden until the site has a Google client ID. Signs in, links an
 * existing account with the same email, or creates a confirmed account, then goes on to
 * `?next=` (or home; staff to their overview).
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
  const box = useRef<HTMLDivElement>(null);
  const [loadError, setLoadError] = useState(false);
  const clientId = config?.googleClientId;

  // Kept in a ref so Google's callback always uses the latest navigate/params.
  const onCredential = useRef<(credential: string) => void>(() => {});
  onCredential.current = (credential) =>
    google.mutate(credential, {
      onSuccess: ({ user }) =>
        navigate(
          user.role === 'admin' && !params.get('next')
            ? '/admin'
            : safeRedirect(params.get('next')),
          { replace: true },
        ),
    });

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !box.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => onCredential.current(credential),
          ux_mode: 'popup',
        });
        const dark = document.documentElement.classList.contains('dark');
        window.google.accounts.id.renderButton(box.current, {
          type: 'standard',
          theme: dark ? 'filled_black' : 'outline',
          size: 'large',
          shape: 'pill',
          text,
          logo_alignment: 'center',
          width: Math.min(box.current.offsetWidth || 360, 400),
        });
      })
      .catch(() => setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [clientId, text]);

  if (!clientId) return null;

  return (
    <div className="space-y-3">
      {google.error && <Alert tone="error">{google.error.message}</Alert>}
      {loadError && (
        <Alert tone="error">Google sign-in couldn't load. Check your connection.</Alert>
      )}
      <div ref={box} className="flex min-h-10 w-full justify-center" />
      <div className="flex items-center gap-3 text-xs text-subtle">
        <span className="h-px flex-1 bg-line" />
        or with email
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
