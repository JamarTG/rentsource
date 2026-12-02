import { formatDate, formatJMD, PACKAGE_KIND_LABELS, type Order } from '@rentsource/shared';
import { emailLayout, escapeHtml, paragraph, type RenderedEmail } from '../layout.js';

const dayCount = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

export function paymentReceiptTemplate(p: {
  name: string;
  order: Order;
  listingUrl: string;
  manageUrl: string;
}): RenderedEmail {
  const { order } = p;
  const lines = order.items.map(
    (i) =>
      [
        `${PACKAGE_KIND_LABELS[i.kind]}: ${i.name} (${dayCount(i.durationDays)})`,
        formatJMD(i.priceCents),
      ] as const,
  );
  const rows = [...lines, ['Total paid', formatJMD(order.totalCents)] as const]
    .map(
      ([label, value], index) =>
        `<tr><td style="padding:6px 16px 6px 0;${index === lines.length ? 'font-weight:700;border-top:1px solid #E2E8F0' : 'color:#475569'}">${escapeHtml(label)}</td>` +
        `<td style="padding:6px 0;text-align:right;font-weight:600;${index === lines.length ? 'border-top:1px solid #E2E8F0' : ''}">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  const live = order.listing.status === 'active' && order.listing.expiresAt;
  const status = live
    ? `Your listing is live until ${formatDate(order.listing.expiresAt!)}.`
    : 'Your purchase has been applied to your listing.';

  return {
    subject: `Payment received: ${order.listing.title}`,
    html: emailLayout({
      label: 'Payments',
      preheader: `We received ${formatJMD(order.totalCents)} for ${order.listing.title}.`,
      heading: 'Payment received',
      bodyHtml:
        paragraph(`Hi ${p.name}, thanks for your payment for "${order.listing.title}". ${status}`) +
        `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;font-size:15px;width:100%">${rows}</table>` +
        paragraph(`Order #${order.id}`),
      action: { label: 'View your listing', url: live ? p.listingUrl : p.manageUrl },
      footnote:
        'Keep this email as your receipt. Card details are handled by our payment provider and never stored by us.',
    }),
    text: `Hi ${p.name},

Thanks for your payment for "${order.listing.title}". ${status}

${lines.map(([l, v]) => `${l}: ${v}`).join('\n')}
Total paid: ${formatJMD(order.totalCents)}

Order #${order.id}
${live ? p.listingUrl : p.manageUrl}`,
  };
}
