import { useState } from 'react';
import { Link } from 'react-router';
import { CheckIcon } from '@/components/ui/icons';
import { useCurrentUser, useResendVerification } from '@/features/auth/hooks';
import { useMyListings } from '@/features/my-listings/hooks';

const hiddenKey = (userId: number) => `rentsource:getting-started-hidden:${userId}`;

function isHidden(userId: number): boolean {
  try {
    return localStorage.getItem(hiddenKey(userId)) === '1';
  } catch {
    return false;
  }
}

interface Step {
  label: string;
  hint: string;
  done: boolean;
  action?: React.ReactNode;
}

/**
 * "Getting started": a few steps that tick themselves from what the site already knows
 * (email confirmed, phone added, first listing). Disappears once everything is done, or when
 * the person hides it (renters may never list anything). Nothing here is required.
 */
export function GettingStarted({ className = '' }: { className?: string }) {
  const { data: user } = useCurrentUser();
  const { data: listings } = useMyListings();
  const resend = useResendVerification();
  const [hidden, setHidden] = useState(() => (user ? isHidden(user.id) : false));
  if (!user || user.role === 'admin' || hidden || !listings) return null;

  const steps: Step[] = [
    { label: 'Create your account', hint: 'Done. Welcome!', done: true },
    {
      label: 'Confirm your email',
      hint: 'So owners and renters know you’re real, and you get message alerts.',
      done: user.emailVerified,
      action: resend.isSuccess ? (
        <span className="text-sm text-subtle">Sent. Check your inbox.</span>
      ) : (
        <button
          type="button"
          onClick={() => resend.mutate()}
          disabled={resend.isPending}
          className="text-sm font-semibold text-brand-strong underline-offset-2 hover:underline"
        >
          Resend the email
        </button>
      ),
    },
    {
      label: 'Add your phone number',
      hint: 'Kept private, never shown on your listings. Helps keep your account secure.',
      done: Boolean(user.phone),
      action: (
        <Link
          to="/account"
          className="text-sm font-semibold text-brand-strong underline-offset-2 hover:underline"
        >
          Add it
        </Link>
      ),
    },
    {
      label: 'List your first item',
      hint: 'Free, and it stays up for as long as you want.',
      done: listings.length > 0,
      action: (
        <Link
          to="/my/listings/new"
          className="text-sm font-semibold text-brand-strong underline-offset-2 hover:underline"
        >
          List an item
        </Link>
      ),
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  const hide = () => {
    try {
      localStorage.setItem(hiddenKey(user.id), '1');
    } catch {
      /* private mode: hidden for this visit only */
    }
    setHidden(true);
  };

  return (
    <section
      aria-labelledby="getting-started"
      className={`rounded-2xl bg-surface p-5 ${className}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="getting-started" className="text-lg font-bold">
          Getting started
        </h2>
        <span className="text-sm text-subtle">
          {doneCount} of {steps.length} done
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div
          className="h-full rounded-full bg-brand-500 transition-[width]"
          style={{ width: `${(doneCount / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-4 space-y-3">
        {steps.map((step) => (
          <li key={step.label} className="flex gap-3">
            <span
              className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${
                step.done ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink/25'
              }`}
              aria-hidden="true"
            >
              {step.done && <CheckIcon className="size-3.5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`font-semibold ${step.done ? 'text-subtle line-through' : ''}`}>
                {step.label}
                <span className="sr-only">{step.done ? ' (done)' : ' (to do)'}</span>
              </p>
              {!step.done && (
                <>
                  <p className="text-sm text-subtle">{step.hint}</p>
                  {step.action && <div className="mt-1">{step.action}</div>}
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={hide}
        className="mt-4 text-sm text-subtle underline-offset-2 hover:underline"
      >
        Hide this
      </button>
    </section>
  );
}
