import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { BRAND, type ContactMethod } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import {
  CheckIcon,
  CopyIcon,
  LockIcon,
  MailSolidIcon,
  PhoneSolidIcon,
  WhatsAppIcon,
} from '@/components/ui/icons';
import { useCurrentUser } from '@/features/auth/hooks';
import { useListingContact } from './hooks';
import { Tag } from '@/components/ui/Tag';

const METHOD_INFO: Record<ContactMethod, { label: string; icon: ReactNode }> = {
  whatsapp: { label: 'WhatsApp', icon: <WhatsAppIcon className="size-3" /> },
  phone: { label: 'Phone', icon: <PhoneSolidIcon className="size-3" /> },
  email: { label: 'Email', icon: <MailSolidIcon className="size-3" /> },
};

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
      <h2 id="contact-heading" className="text-base font-bold">
        {user ? 'Other ways to reach them' : 'Contact the owner'}
      </h2>

      {userPending ? (
        <Spinner className="mt-3 size-5 text-ink" />
      ) : !user ? (
        <div className="mt-3 space-y-4">
          <MethodChips methods={methods} />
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

      <p className="mt-4 border-t border-line pt-4 text-xs text-subtle">
        Rentals are arranged directly with the owner. See the item before paying, and agree the
        price and return date in writing.
      </p>
    </section>
  );
}

/** tel: link that dials straight away on phones. */
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Which methods exist, shown to signed-out visitors without revealing any details. */
function MethodChips({ methods }: { methods: ContactMethod[] }) {
  if (methods.length === 0) return null;
  return (
    <div>
      <p className="text-sm text-subtle">Available by:</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {methods.map((method) => (
          <li key={method}>
            <Tag icon={METHOD_INFO[method].icon}>{METHOD_INFO[method].label}</Tag>
          </li>
        ))}
      </ul>
    </div>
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
    return (
      <p className="mt-3 text-sm text-subtle">This owner hasn't added any contact details yet.</p>
    );
  }

  return (
    <div className="mt-3 space-y-3">
      <ul className="divide-y divide-line rounded-xl border border-line bg-white">
        {whatsappNumber && whatsappLink && (
          <ContactRow
            icon={<WhatsAppIcon className="size-6" />}
            label="WhatsApp"
            value={whatsappNumber}
            valueHref={whatsappLink}
            actions={[
              {
                kind: 'link',
                href: whatsappLink,
                label: 'Chat',
                icon: <WhatsAppIcon className="size-4" />,
                external: true,
              },
              { kind: 'copy', label: 'Copy WhatsApp number' },
            ]}
          />
        )}
        {phone && (
          <ContactRow
            icon={<PhoneSolidIcon className="size-6" />}
            label="Phone"
            value={phone}
            valueHref={telHref(phone)}
            actions={[
              {
                kind: 'link',
                href: telHref(phone),
                label: 'Call',
                icon: <PhoneSolidIcon className="size-4" />,
              },
              { kind: 'copy', label: 'Copy phone number' },
            ]}
          />
        )}
        {email && mailLink && (
          <ContactRow
            icon={<MailSolidIcon className="size-6" />}
            label="Email"
            value={email}
            actions={[
              {
                kind: 'link',
                href: mailLink,
                label: 'Email',
                icon: <MailSolidIcon className="size-4" />,
              },
              { kind: 'copy', label: 'Copy email address' },
            ]}
          />
        )}
      </ul>
    </div>
  );
}

type RowAction =
  | { kind: 'link'; href: string; label: string; icon: ReactNode; external?: boolean }
  | { kind: 'copy'; label: string };

const actionPill =
  'inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-ink/50 px-3 text-sm font-semibold hover:border-ink hover:bg-surface';

/**
 * One way to reach the owner: icon, label, the number/address (tappable when `valueHref`
 * is given, e.g. tel: to call straight away) and pill actions.
 */
function ContactRow({
  icon,
  label,
  value,
  valueHref,
  actions,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  valueHref?: string;
  actions: RowAction[];
}) {
  return (
    <li className="px-4 py-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-subtle">{label}</p>
          {valueHref ? (
            <a href={valueHref} className="block break-words font-semibold hover:underline">
              <WrappableValue value={value} />
            </a>
          ) : (
            <p className="break-words font-semibold">
              <WrappableValue value={value} />
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {actions.map((action) =>
          action.kind === 'copy' ? (
            <CopyButton key="copy" value={value} label={action.label} />
          ) : (
            <a
              key={action.label}
              href={action.href}
              {...(action.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={actionPill}
            >
              {action.icon}
              {action.label}
            </a>
          ),
        )}
      </div>
    </li>
  );
}

function WrappableValue({ value }: { value: string }) {
  const at = value.indexOf('@');
  if (at < 0) return <>{value}</>;
  return (
    <>
      {value.slice(0, at)}
      <wbr />
      {value.slice(at)}
    </>
  );
}

/** "Copy" pill that briefly turns into "Copied". */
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
      // Clipboard can be blocked (e.g. non-secure context); the value is still visible to copy by hand.
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? 'Copied' : label}
      className={actionPill}
    >
      {copied ? (
        <>
          <CheckIcon className="size-3.5 text-brand-600" />
          Copied
        </>
      ) : (
        <>
          <CopyIcon className="size-4" />
          Copy
        </>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? 'Copied to clipboard' : ''}
      </span>
    </button>
  );
}
