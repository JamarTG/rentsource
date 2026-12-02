import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { BRAND, type ContactMethod } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink, buttonClasses } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import {
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  LockIcon,
  MailSolidIcon,
  PhoneSolidIcon,
  WhatsAppIcon,
} from '@/components/ui/icons';
import { useCurrentUser } from '@/features/auth/hooks';
import { useListingContact } from './hooks';

const METHOD_LABELS: Record<ContactMethod, string> = {
  whatsapp: 'WhatsApp',
  phone: 'phone',
  email: 'email',
};

/** "WhatsApp", "WhatsApp or phone", "WhatsApp, phone or email". */
const joinMethods = (labels: string[]) =>
  labels.length <= 1 ? (labels[0] ?? '') : `${labels.slice(0, -1).join(', ')} or ${labels.at(-1)}`;

interface ContactPanelProps {
  slug: string;
  title: string;
  methods: ContactMethod[];
}

/**
 * How to reach the owner. Everyone can see *which* methods are offered; the actual
 * number or address is only fetched for signed-in users. Visitors are sent to sign in
 * (or register) and come straight back to this listing afterwards.
 */
export function ContactPanel({ slug, title, methods }: ContactPanelProps) {
  const { data: user, isPending: userPending } = useCurrentUser();
  const location = useLocation();
  const contact = useListingContact(slug, Boolean(user));
  const next = encodeURIComponent(location.pathname);

  return (
    <section aria-labelledby="contact-heading">
      <h2 id="contact-heading" className={user ? 'text-sm text-subtle' : 'text-base font-bold'}>
        {user ? 'Or reach them on' : 'Contact the owner'}
      </h2>

      {userPending ? (
        <Spinner className="mt-3 size-5 text-ink" />
      ) : !user ? (
        <div className="mt-3 space-y-4">
          <MethodLine methods={methods} />
          <ButtonLink to={`/login?next=${next}`} size="lg" className="w-full">
            <LockIcon />
            Sign in to message the owner
          </ButtonLink>
          <p className="text-center text-sm text-subtle">
            New here?{' '}
            <Link to={`/register?next=${next}`} className="font-semibold text-ink underline">
              Create a free account
            </Link>
          </p>
        </div>
      ) : contact.isPending ? (
        <Spinner className="mt-3 size-5 text-ink" />
      ) : contact.isError ? (
        <Alert tone="error" className="mt-3">
          {contact.error.message}
        </Alert>
      ) : (
        <ContactOptions
          ownerName={contact.data.ownerName}
          title={title}
          whatsappUrl={contact.data.whatsappUrl}
          whatsappNumber={contact.data.whatsappNumber}
          phone={contact.data.phone}
          email={contact.data.email}
        />
      )}
    </section>
  );
}

/** tel: link that dials straight away on phones. */
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Which methods exist, shown to signed-out visitors without revealing any details. */
function MethodLine({ methods }: { methods: ContactMethod[] }) {
  if (methods.length === 0) return null;
  return (
    <p className="text-sm text-subtle">
      Reachable by {joinMethods(methods.map((method) => METHOD_LABELS[method]))}.
    </p>
  );
}

function ContactOptions({
  ownerName,
  title,
  whatsappUrl,
  whatsappNumber,
  phone,
  email,
}: {
  ownerName: string;
  title: string;
  whatsappUrl: string | null;
  whatsappNumber: string | null;
  phone: string | null;
  email: string | null;
}) {
  const pageUrl = window.location.href;
  const greeting = `Hi ${ownerName.split(' ')[0]}, I'm interested in renting your "${title}" on ${BRAND.name}.`;

  const whatsappLink = whatsappUrl
    ? `${whatsappUrl}?text=${encodeURIComponent(`${greeting}\n${pageUrl}`)}`
    : null;
  const mailLink = email
    ? `mailto:${email}?subject=${encodeURIComponent(`Rental enquiry: ${title}`)}&body=${encodeURIComponent(
        `${greeting}\n\nDates I need it:\nPickup or delivery:\n\n${pageUrl}`,
      )}`
    : null;

  if (!whatsappLink && !phone && !mailLink) {
    return <p className="mt-2 text-sm text-subtle">No contact details added yet.</p>;
  }

  return (
    <ul className="-mx-2 mt-1.5">
      {whatsappNumber && whatsappLink && (
        <ContactRow
          icon={<WhatsAppIcon className="size-4" />}
          label="WhatsApp"
          value={whatsappNumber}
          href={whatsappLink}
          external
        />
      )}
      {phone && (
        <ContactRow
          icon={<PhoneSolidIcon className="size-4" />}
          label="Call"
          value={phone}
          href={telHref(phone)}
          copyLabel="Copy phone number"
        />
      )}
      {email && mailLink && (
        <ContactRow
          icon={<MailSolidIcon className="size-4" />}
          label="Email"
          value={email}
          href={mailLink}
          copyLabel="Copy email address"
        />
      )}
    </ul>
  );
}

function ContactRow({
  icon,
  label,
  value,
  href,
  external = false,
  copyLabel,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  href: string;
  external?: boolean;
  copyLabel?: string;
}) {
  return (
    <li className="flex items-center gap-1 rounded-lg text-sm hover:bg-white">
      <a
        href={href}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5"
      >
        <span className={`shrink-0 ${external ? 'text-brand-strong' : 'text-subtle'}`}>{icon}</span>
        <span className="min-w-0 flex-1 truncate font-medium">
          <span className="sr-only">{label} </span>
          {value}
        </span>
        {external && (
          <span className={rowAction}>
            Chat
            <ChevronRightIcon className="size-3.5" />
          </span>
        )}
      </a>
      {copyLabel && <CopyButton value={value} label={copyLabel} />}
    </li>
  );
}

/**
 * The one action at the end of every contact row ("chat ›", "copy"): the same raised
 * secondary pill and width on every row, so the rows line up and read as a set.
 */
const rowAction = buttonClasses('secondary', 'xs', 'w-[5.25rem] shrink-0 gap-1 lowercase');

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      return;
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? 'Copied' : label}
      title={copied ? 'Copied' : 'Copy'}
      className={`${rowAction} mr-2`}
    >
      {copied ? (
        <>
          Copied
          <CheckIcon className="size-3.5 text-brand-strong motion-safe:animate-pop" />
        </>
      ) : (
        <>
          Copy
          <CopyIcon className="size-3.5" />
        </>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? 'Copied to clipboard' : ''}
      </span>
    </button>
  );
}
