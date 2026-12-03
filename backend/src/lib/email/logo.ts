import sharp from 'sharp';

/**
 * The logo as a PNG for emails. Email apps (Gmail especially) block SVG and can't load
 * images from a private address, so the mailer attaches this to every email and the layout
 * shows it by Content-ID. Still the old arrows mark; the site logo is now
 * frontend/src/assets/logo.png.
 */
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="8" fill="#0F766E"/>
  <g fill="none" stroke="#0F172A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M8.6 14.2A7.6 7.6 0 0 1 22.4 11.2"/><path d="M22.9 6.9 22.6 11.4 18.2 10.6"/>
    <path d="M23.4 17.8A7.6 7.6 0 0 1 9.6 20.8"/><path d="M9.1 25.1 9.4 20.6 13.8 21.4"/>
  </g>
  <circle cx="16" cy="16" r="2.6" fill="#F6D36B"/>
</svg>`;

let cached: Promise<Buffer> | undefined;

/** 96×96 PNG (shown at 30px, so it stays sharp on high-density screens). Made once. */
export function emailLogoPng(): Promise<Buffer> {
  cached ??= sharp(Buffer.from(LOGO_SVG)).resize(96, 96).png().toBuffer();
  return cached;
}
