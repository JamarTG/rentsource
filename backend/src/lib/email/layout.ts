import { BRAND } from '@rentsource/shared';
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

interface LayoutOptions {
  preheader: string;
  heading: string;
  /** Pre-escaped HTML paragraphs. */
  bodyHtml: string;
  action?: { label: string; url: string };
  footnote?: string;
}

/** Table-based layout: the only reliable approach across email clients. */
export function emailLayout({
  preheader,
  heading,
  bodyHtml,
  action,
  footnote,
}: LayoutOptions): string {
  const button = action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0">
        <tr><td style="background:#0F766E;border-radius:6px">
          <a href="${escapeHtml(action.url)}" style="display:inline-block;padding:12px 22px;color:#ffffff;font-weight:600;text-decoration:none">${escapeHtml(action.label)}</a>
        </td></tr>
      </table>
      <p style="font-size:13px;color:#475569;margin:0 0 16px">If the button doesn't work, copy this link into your browser:<br><span style="word-break:break-all">${escapeHtml(action.url)}</span></p>`
    : '';

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;background:#F1F5F4;font-family:'DM Sans',Arial,Helvetica,sans-serif;color:#0F172A">
  <span style="display:none;max-height:0;overflow:hidden">${escapeHtml(preheader)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F4;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;border:1px solid #E2E8F0">
        <tr><td style="padding:20px 28px;border-bottom:3px solid #F97362">
          <a href="${escapeHtml(env.APP_URL)}" style="font-size:20px;font-weight:700;color:#0F766E;text-decoration:none">${BRAND.name}</a>
        </td></tr>
        <tr><td style="padding:28px;font-size:15px;line-height:1.55">
          <h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(heading)}</h1>
          ${bodyHtml}
          ${button}
          ${footnote ? `<p style="font-size:13px;color:#475569;margin:16px 0 0">${escapeHtml(footnote)}</p>` : ''}
        </td></tr>
      </table>
      <p style="font-size:12px;color:#475569;margin:16px 0 0">${BRAND.name} · ${escapeHtml(BRAND.description)}</p>
    </td></tr>
  </table>
</body>
</html>`;
}

export function paragraph(text: string): string {
  return `<p style="margin:0 0 14px">${escapeHtml(text)}</p>`;
}
