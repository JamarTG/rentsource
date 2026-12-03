import { BRAND, LEGAL } from '@rentsource/shared';
import { env } from '../../config/env.js';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** Escapes text for safe inclusion in HTML. Always use for user-supplied values. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Brand colours for email. Email clients can't read CSS variables, so these mirror the
 * light-theme tokens in frontend/src/styles/index.css. Keep them in step.
 */
export const EMAIL_COLORS = {
  teal: '#0F766E',
  tealLight: '#148F81',
  /** The gold of the hand in the logo; used for "JA" in the name. */
  gold: '#E0A92A',
  ink: '#0F172A',
  subtle: '#475569',
  line: '#E2E8F0',
  tint: '#EAF4F1',
  footerText: '#D3F1EC',
  footerMuted: '#A7E2D9',
} as const;
const C = EMAIL_COLORS;

const FONT = "'DM Sans','Helvetica Neue',Helvetica,Arial,sans-serif";

/** Content-ID of the logo the mailer attaches to every email (see mailer.ts). */
export const LOGO_CID = 'rentsource-logo';

/** A listing shown at the top of the card: photo, title, then price and place. */
export interface EmailListing {
  title: string;
  /** e.g. "J$8,000" */
  price: string;
  /** e.g. "per day · Kingston & St. Andrew" */
  details: string;
  /** Absolute URL of a photo (public site only; leave out if there isn't one). */
  imageUrl?: string | null;
}

interface LayoutOptions {
  preheader: string;
  heading: string;
  /** Pre-escaped HTML. Use `paragraph()` for text and `messageBubble()` for chat messages. */
  bodyHtml: string;
  action?: { label: string; url: string };
  footnote?: string;
  /** Small label at the top right, e.g. "Messages" or "Your listings". */
  label?: string;
  /** Shows the listing (photo, title, price) at the top of the card. */
  listing?: EmailListing;
}

function button(label: string, url: string) {
  return `
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0">
  <tr><td align="center" bgcolor="${C.teal}" style="border-radius:999px;background:${C.teal};background-image:linear-gradient(${C.tealLight},${C.teal});box-shadow:inset 0 1px 0 rgba(255,255,255,0.35)">
    <a href="${escapeHtml(url)}" style="display:block;padding:14px 28px;font-family:${FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${escapeHtml(label)}</a>
  </td></tr>
</table>
<p style="margin:14px 0 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${C.subtle}">Button not working? Copy this link into your browser:<br><a href="${escapeHtml(url)}" style="color:${C.teal};word-break:break-all">${escapeHtml(url)}</a></p>`;
}

function listingBlock(listing: EmailListing) {
  const photo = listing.imageUrl
    ? `<tr><td><img src="${escapeHtml(listing.imageUrl)}" width="600" alt="${escapeHtml(listing.title)}" style="display:block;width:100%;height:auto;max-height:260px;object-fit:cover;border-radius:18px 18px 0 0"></td></tr>`
    : '';
  return `${photo}
<tr><td style="padding:22px 28px 0;font-family:${FONT}">
  <p style="margin:0;font-size:18px;font-weight:700;color:${C.ink}">${escapeHtml(listing.title)}</p>
  <p style="margin:4px 0 0;font-size:15px;color:${C.subtle}"><strong style="font-size:18px;color:${C.ink}">${escapeHtml(listing.price)}</strong> ${escapeHtml(listing.details)}</p>
</td></tr>
<tr><td style="padding:22px 28px 0"><div style="height:1px;line-height:1px;font-size:0;background:${C.line}">&nbsp;</div></td></tr>`;
}

/**
 * The RentSource email: logo header, a white card (optionally led by a listing), a rounded
 * teal button and the teal "Need it? Rent it." footer. Table-based, with inline styles: the
 * only reliable approach across email clients.
 */
export function emailLayout({
  preheader,
  heading,
  bodyHtml,
  action,
  footnote,
  label,
  listing,
}: LayoutOptions): string {
  const site = escapeHtml(env.APP_URL);
  const footerLink = (text: string, path: string) =>
    `<a href="${site}${path}" style="color:#ffffff;text-decoration:underline">${text}</a>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:${C.tint};-webkit-font-smoothing:antialiased">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.tint}" style="background:${C.tint}">
<tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">

  <tr><td style="padding:0 4px 18px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td><a href="${site}" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="padding-right:8px"><img src="cid:${LOGO_CID}" width="40" height="40" alt="" style="display:block"></td>
        <td style="font-family:${FONT};font-size:24px;font-weight:700;letter-spacing:-0.4px"><span style="color:${C.teal}">Rent</span><span style="color:${C.ink}">Source</span></td>
      </tr></table></a></td>
      ${label ? `<td align="right" style="font-family:${FONT};font-size:13px;font-weight:600;color:${C.teal}">${escapeHtml(label)}</td>` : ''}
    </tr></table>
  </td></tr>

  <tr><td style="background:#ffffff;border-radius:18px;box-shadow:0 2px 10px rgba(15,23,42,0.08)">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${listing ? listingBlock(listing) : ''}
      <tr><td style="padding:${listing ? '22px' : '30px'} 28px 0;font-family:${FONT};font-size:15px;line-height:1.6;color:${C.ink}">
        <h1 style="margin:0 0 14px;font-size:${listing ? '19px' : '23px'};line-height:1.3;font-weight:700;color:${C.ink}">${escapeHtml(heading)}</h1>
        ${bodyHtml}
      </td></tr>
      ${action ? `<tr><td style="padding:12px 28px 0">${button(action.label, action.url)}</td></tr>` : ''}
      ${footnote ? `<tr><td style="padding:18px 28px 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${C.subtle}">${escapeHtml(footnote)}</td></tr>` : ''}
      <tr><td style="height:30px;line-height:30px;font-size:0">&nbsp;</td></tr>
    </table>
  </td></tr>

  <tr><td style="padding:22px 0 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.teal}" style="background:${C.teal};border-radius:14px"><tr>
      <td style="padding:20px 24px;font-family:${FONT};font-size:13px;line-height:1.7;color:${C.footerText}">
        <strong style="color:#ffffff;font-size:15px">${escapeHtml(BRAND.tagline)}</strong><br>
        ${escapeHtml(BRAND.description)}<br>
        ${footerLink('Browse listings', '/')} &nbsp;·&nbsp; ${footerLink('Wanted', '/wanted')} &nbsp;·&nbsp; ${footerLink('My messages', '/messages')}<br>
        <span style="font-size:12px;color:${C.footerMuted}">Need help? <a href="mailto:${escapeHtml(LEGAL.supportEmail)}" style="color:${C.footerMuted}">${escapeHtml(LEGAL.supportEmail)}</a> · You're getting this because you have a ${BRAND.name} account.</span>
      </td>
    </tr></table>
  </td></tr>

</table>
</td></tr></table>
</body>
</html>`;
}

export function paragraph(text: string): string {
  return `<p style="margin:0 0 14px">${escapeHtml(text)}</p>`;
}

/** A chat message: the sender's initials in a circle, then the text in a bubble. */
export function messageBubble({
  senderName,
  intro,
  text,
}: {
  senderName: string;
  /** Plain text before the bubble, e.g. "Hi Andre, Jamari M. asked:" (sender name is bolded). */
  intro: string;
  text: string;
}): string {
  const initials =
    senderName
      .split(/\s+/)
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?';
  const introHtml = escapeHtml(intro).replace(
    escapeHtml(senderName),
    `<strong style="color:${C.ink}">${escapeHtml(senderName)}</strong>`,
  );
  return `
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 14px"><tr>
  <td valign="top" style="padding-right:12px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td width="38" height="38" align="center" valign="middle" bgcolor="${C.tint}" style="width:38px;height:38px;border-radius:999px;background:${C.tint};font-family:${FONT};font-size:14px;font-weight:700;color:${C.teal}">${escapeHtml(initials)}</td>
    </tr></table>
  </td>
  <td valign="top">
    <p style="margin:0 0 6px;font-size:14px;color:${C.subtle}">${introHtml}</p>
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="background:${C.tint};border-radius:18px 18px 18px 4px;padding:12px 16px;font-family:${FONT};font-size:16px;line-height:1.45;color:${C.ink};white-space:pre-line">${escapeHtml(text)}</td>
    </tr></table>
  </td>
</tr></table>`;
}
