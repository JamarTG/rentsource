import type { AutoFlag } from '@rentsource/shared';
import { ROOTS, WHOLE_WORDS } from './word-list.js';

/** The parts of a listing people can write in, all shown publicly. */
export interface CheckableListing {
  title: string;
  description: string;
  conditions?: string | null;
  deliveryNotes?: string | null;
  area?: string | null;
  priceCents: number;
}

/** Anything under J$50 is almost always a typo or bait ("J$1 generator"). */
const MIN_SENSIBLE_PRICE_CENTS = 50_00;

const LOOK_ALIKES: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '!': 'i',
};

/** Lower-cases and swaps look-alike characters back, so "Sh1t" and "B0MBO" read as words. */
function normalise(word: string): string {
  return word
    .toLowerCase()
    .replace(/[013457@$!]/g, (c) => LOOK_ALIKES[c] ?? c)
    .replace(/[^a-z]/g, '');
}

const wholeWords = new Set<string>(WHOLE_WORDS);

/** Swear words found in the text, as the person wrote them (for highlighting). */
export function findBadWords(text: string): string[] {
  const found = new Set<string>();
  // Split on spaces and most punctuation, but keep look-alike symbols inside words.
  for (const raw of text.split(/[\s.,;:!?"'()[\]{}<>/\\|*+=~`^-]+/)) {
    if (!raw) continue;
    const word = normalise(raw);
    if (!word) continue;
    if (wholeWords.has(word) || ROOTS.some((root) => word.includes(root))) found.add(raw);
  }
  return [...found];
}

const PHONE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b|\b\d{3}[\s.-]\d{4}\b/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|net|org|jm|io|co|me|ly)\b(?:\/\S*)?/gi;

/** Phone numbers, emails and web links in the text. */
export function findContactDetails(text: string): string[] {
  return [
    ...new Set([
      ...(text.match(EMAIL) ?? []),
      ...(text.match(PHONE) ?? []),
      ...(text.match(LINK) ?? []),
    ]),
  ];
}

/** True when text is mostly capital letters (and long enough for that to mean shouting). */
export function isShouting(text: string, minLetters: number): boolean {
  const letters = text.replace(/[^A-Za-z]/g, '');
  if (letters.length < minLetters) return false;
  const upper = letters.replace(/[^A-Z]/g, '').length;
  return upper / letters.length >= 0.7;
}

/** The fields people write in, as the listing form names them. */
const TEXT_FIELDS = ['title', 'description', 'conditions', 'deliveryNotes', 'area'] as const;

/**
 * Swear words and contact details in any set of text fields (Wanted posts use this), with
 * the owner's messages keyed by field. Empty when clean.
 */
export function checkText(fields: Record<string, string | null | undefined>): CheckResult {
  const fieldErrors: Record<string, string[]> = {};
  const bad: string[] = [];
  const contact: string[] = [];
  for (const [field, text] of Object.entries(fields)) {
    if (!text) continue;
    const b = findBadWords(text);
    const c = findContactDetails(text);
    if (b.length) (fieldErrors[field] ??= []).push(`Remove offensive words: ${quote(b)}.`);
    if (c.length)
      (fieldErrors[field] ??= []).push(
        `Remove contact details: ${quote(c)}. People reply to you on the site.`,
      );
    bad.push(...b);
    contact.push(...c);
  }
  const flags: AutoFlag[] = [];
  if (bad.length)
    flags.push({ kind: 'language', label: 'Offensive language', words: [...new Set(bad)] });
  if (contact.length)
    flags.push({
      kind: 'contact',
      label: 'Phone number, email or link in the text',
      words: [...new Set(contact)],
    });
  return { flags, fieldErrors };
}

const quote = (words: string[]) => words.map((w) => `"${w}"`).join(', ');

export interface CheckResult {
  /** For staff: what was found, across the whole listing. */
  flags: AutoFlag[];
  /** For the owner: what to fix, under each field (the form shows these in place). */
  fieldErrors: Record<string, string[]>;
}

/**
 * Checks a listing before it goes live. No flags = it can go live straight away. Otherwise the
 * owner is shown what looks off, under each field, and can fix it or send it to staff anyway.
 */
export function checkListing(listing: CheckableListing): CheckResult {
  const fieldErrors: Record<string, string[]> = {};
  const add = (field: string, message: string) => (fieldErrors[field] ??= []).push(message);
  const allBad: string[] = [];
  const allContact: string[] = [];

  for (const field of TEXT_FIELDS) {
    const text = listing[field];
    if (!text) continue;
    const bad = findBadWords(text);
    if (bad.length) {
      allBad.push(...bad);
      add(field, `Remove offensive words: ${quote(bad)}.`);
    }
    const contact = findContactDetails(text);
    if (contact.length) {
      allContact.push(...contact);
      add(
        field,
        `Remove contact details: ${quote(contact)}. Add them in your contact settings instead.`,
      );
    }
  }

  const shoutingTitle = isShouting(listing.title, 8);
  const shoutingDescription = isShouting(listing.description, 40);
  if (shoutingTitle) add('title', 'Avoid writing in all capitals.');
  if (shoutingDescription) add('description', 'Avoid writing in all capitals.');

  const lowPrice = listing.priceCents < MIN_SENSIBLE_PRICE_CENTS;
  if (lowPrice) add('priceCents', 'This price looks too low.');

  const flags: AutoFlag[] = [];
  if (allBad.length)
    flags.push({ kind: 'language', label: 'Offensive language', words: [...new Set(allBad)] });
  if (allContact.length)
    flags.push({
      kind: 'contact',
      label: 'Phone number, email or link in the text',
      words: [...new Set(allContact)],
    });
  if (shoutingTitle || shoutingDescription)
    flags.push({ kind: 'shouting', label: 'Written mostly in capital letters', words: [] });
  if (lowPrice) flags.push({ kind: 'price', label: 'Price looks too low', words: [] });

  return { flags, fieldErrors };
}
