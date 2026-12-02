import { BRAND, formatDate, formatJMD } from '@rentsource/shared';
import { emailLayout, paragraph, type RenderedEmail } from '../layout.js';

interface Base {
  name: string;
  businessName: string;
  url: string;
}

export function verificationReceivedTemplate(p: Base & { feeCents: number }): RenderedEmail {
  const fee = formatJMD(p.feeCents);
  return {
    subject: `We got your verification request: ${p.businessName}`,
    html: emailLayout({
      label: 'Verification',
      preheader: "We'll call you to confirm your details and arrange payment.",
      heading: 'Verification request received',
      bodyHtml:
        paragraph(`Hi ${p.name}, thanks for asking to verify ${p.businessName} on ${BRAND.name}.`) +
        paragraph(
          `Someone from our team will call you to confirm your business details and arrange the ${fee} fee. Your badge goes live as soon as that's done.`,
        ),
      action: { label: 'See your request', url: p.url },
    }),
    text: `Hi ${p.name},\n\nThanks for asking to verify ${p.businessName} on ${BRAND.name}. We'll call you to confirm your details and arrange the ${fee} fee. Your badge goes live as soon as that's done.\n\n${p.url}`,
  };
}

export function verificationApprovedTemplate(p: Base & { until: Date }): RenderedEmail {
  const until = formatDate(p.until);
  return {
    subject: `${p.businessName} is now a verified business`,
    html: emailLayout({
      label: 'Verification',
      preheader: `Your listings now show "Verified business" until ${until}.`,
      heading: "You're verified",
      bodyHtml:
        paragraph(`Hi ${p.name}, ${p.businessName} is now verified on ${BRAND.name}.`) +
        paragraph(`Your listings show "✓ Verified business" until ${until}.`),
      action: { label: 'See your account', url: p.url },
    }),
    text: `Hi ${p.name},\n\n${p.businessName} is now verified on ${BRAND.name}. Your listings show "Verified business" until ${until}.\n\n${p.url}`,
  };
}

export function verificationDeclinedTemplate(
  p: Base & { reason: string; revoked: boolean },
): RenderedEmail {
  const what = p.revoked
    ? 'Your business verification was removed'
    : "We couldn't verify your business";
  return {
    subject: `${what}: ${p.businessName}`,
    html: emailLayout({
      label: 'Verification',
      preheader: p.reason,
      heading: what,
      bodyHtml:
        paragraph(`Hi ${p.name}, about ${p.businessName}:`) +
        paragraph(p.reason) +
        paragraph('Reply to this email if you have questions.'),
      action: { label: 'See your account', url: p.url },
    }),
    text: `Hi ${p.name},\n\n${what} (${p.businessName}).\n\n${p.reason}\n\n${p.url}`,
  };
}
