import { BRAND, LEGAL } from '@rentsource/shared';
import { emailLayout, paragraph, type RenderedEmail } from '../layout.js';

export function verifyEmailTemplate(p: { name: string; url: string }): RenderedEmail {
  const subject = `Confirm your email for ${BRAND.name}`;
  const html = emailLayout({
    label: 'Account',
    preheader: 'Confirm your email address to finish setting up your account.',
    heading: `Welcome to ${BRAND.name}, ${p.name}`,
    bodyHtml: paragraph(
      'Please confirm your email address so you can list items and send rental enquiries.',
    ),
    action: { label: 'Confirm email', url: p.url },
    footnote:
      "This link expires in 48 hours. If you didn't create an account, you can ignore this email.",
  });
  const text = `Welcome to ${BRAND.name}, ${p.name}.

Confirm your email address so you can list items and send rental enquiries:
${p.url}

This link expires in 48 hours. If you didn't create an account, you can ignore this email.`;
  return { subject, html, text };
}

export function resetPasswordTemplate(p: { name: string; url: string }): RenderedEmail {
  const subject = `Reset your ${BRAND.name} password`;
  const html = emailLayout({
    label: 'Account',
    preheader: 'Use this link to choose a new password.',
    heading: 'Reset your password',
    bodyHtml: paragraph(`Hi ${p.name}, we received a request to reset your password.`),
    action: { label: 'Choose a new password', url: p.url },
    footnote:
      "This link expires in 1 hour and can be used once. If you didn't ask for this, you can ignore this email; your password won't change.",
  });
  const text = `Hi ${p.name},

We received a request to reset your ${BRAND.name} password. Choose a new one here:
${p.url}

This link expires in 1 hour and can be used once. If you didn't ask for this, ignore this email.`;
  return { subject, html, text };
}

export function passwordChangedTemplate(p: { name: string; supportUrl: string }): RenderedEmail {
  const subject = `Your ${BRAND.name} password was changed`;
  const html = emailLayout({
    label: 'Account',
    preheader: 'Your password was just changed.',
    heading: 'Your password was changed',
    bodyHtml:
      paragraph(
        `Hi ${p.name}, the password for your ${BRAND.name} account was just changed and all other sessions were signed out.`,
      ) +
      paragraph(
        `If this wasn't you, reset your password immediately using the link below, and tell us at ${LEGAL.supportEmail}.`,
      ),
    action: { label: 'Reset password', url: p.supportUrl },
  });
  const text = `Hi ${p.name},

The password for your ${BRAND.name} account was just changed and all other sessions were signed out.
If this wasn't you, reset your password immediately: ${p.supportUrl}
and tell us at ${LEGAL.supportEmail}.`;
  return { subject, html, text };
}
