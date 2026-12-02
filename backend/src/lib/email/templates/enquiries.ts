import { BRAND, FULFILMENT_LABELS, formatDayRange, type Fulfilment } from '@rentsource/shared';
import { emailLayout, escapeHtml, paragraph, type RenderedEmail } from '../layout.js';

interface EnquiryDetails {
  listingTitle: string;
  listingUrl: string;
  startDate: string;
  endDate: string | null;
  fulfilment: Fulfilment;
  message: string;
}

/** Label/value rows, escaped. Table-based for email clients. */
function detailsTable(rows: [string, string][]): string {
  const body = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#475569;vertical-align:top;white-space:nowrap">${escapeHtml(label)}</td>` +
        `<td style="padding:6px 0;font-weight:600;vertical-align:top">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;font-size:15px">${body}</table>`;
}

function quote(text: string): string {
  return `<blockquote style="margin:0 0 16px;padding:12px 14px;border-left:3px solid #0F766E;background:#F1F5F4;white-space:pre-line">${escapeHtml(text)}</blockquote>`;
}

/** To the owner. Sent with Reply-To set to the renter, so "Reply" reaches them directly. */
export function enquiryReceivedTemplate(
  p: EnquiryDetails & {
    ownerName: string;
    renterName: string;
    renterEmail: string;
    renterPhone: string | null;
    dashboardUrl: string;
  },
): RenderedEmail {
  const dates = formatDayRange(p.startDate, p.endDate);
  const rows: [string, string][] = [
    ['Item', p.listingTitle],
    ['Dates', dates],
    ['Handover', FULFILMENT_LABELS[p.fulfilment]],
    ['From', p.renterName],
    ['Email', p.renterEmail],
    ...(p.renterPhone ? ([['Phone', p.renterPhone]] as [string, string][]) : []),
  ];
  const replySubject = encodeURIComponent(`Re: ${p.listingTitle} on ${BRAND.name}`);

  return {
    subject: `New rental request: ${p.listingTitle}`,
    html: emailLayout({
      label: 'Requests',
      preheader: `${p.renterName} wants to rent your ${p.listingTitle} (${dates}).`,
      heading: `${p.renterName} wants to rent your item`,
      bodyHtml:
        paragraph(`Hi ${p.ownerName}, you have a new rental request on ${BRAND.name}.`) +
        detailsTable(rows) +
        quote(p.message) +
        paragraph(
          `Reply to this email to answer ${p.renterName} directly, or use the button below.`,
        ),
      action: {
        label: `Reply to ${p.renterName}`,
        url: `mailto:${p.renterEmail}?subject=${replySubject}`,
      },
      footnote: `You can also see all your requests at ${p.dashboardUrl}. Confirm the item's condition and agree the return date before handing it over.`,
    }),
    text: `Hi ${p.ownerName},

${p.renterName} wants to rent your "${p.listingTitle}".

Dates: ${dates}
Handover: ${FULFILMENT_LABELS[p.fulfilment]}
Email: ${p.renterEmail}${p.renterPhone ? `\nPhone: ${p.renterPhone}` : ''}

Message:
${p.message}

Reply to this email to answer ${p.renterName} directly.
All your requests: ${p.dashboardUrl}`,
  };
}

/** To the renter, confirming what was sent. */
export function enquirySentTemplate(
  p: EnquiryDetails & { renterName: string; ownerName: string; sentUrl: string },
): RenderedEmail {
  const dates = formatDayRange(p.startDate, p.endDate);
  return {
    subject: `Your request was sent: ${p.listingTitle}`,
    html: emailLayout({
      label: 'Requests',
      preheader: `${p.ownerName} has your request and will contact you directly.`,
      heading: 'Your rental request was sent',
      bodyHtml:
        paragraph(
          `Hi ${p.renterName}, we sent your request to ${p.ownerName}. They will contact you directly by email or phone.`,
        ) +
        detailsTable([
          ['Item', p.listingTitle],
          ['Dates', dates],
          ['Handover', FULFILMENT_LABELS[p.fulfilment]],
        ]) +
        quote(p.message) +
        paragraph('See the item before paying, and agree the price and return date in writing.'),
      action: { label: 'View the listing', url: p.listingUrl },
      footnote: `Your requests: ${p.sentUrl}`,
    }),
    text: `Hi ${p.renterName},

We sent your request for "${p.listingTitle}" to ${p.ownerName}. They will contact you directly.

Dates: ${dates}
Handover: ${FULFILMENT_LABELS[p.fulfilment]}

Your message:
${p.message}

See the item before paying, and agree the price and return date in writing.
Listing: ${p.listingUrl}
Your requests: ${p.sentUrl}`,
  };
}
