import type { ReactNode } from 'react';

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** `text` with every occurrence of `words` marked, so flagged words jump out on the review screen. */
export function Highlight({ text, words }: { text: string; words: string[] }): ReactNode {
  if (words.length === 0) return text;
  const pattern = new RegExp(`(${words.map(escape).join('|')})`, 'gi');
  const lower = new Set(words.map((w) => w.toLowerCase()));
  return text.split(pattern).map((part, i) =>
    lower.has(part.toLowerCase()) ? (
      <mark key={i} className="rounded bg-accent-100 px-0.5 font-semibold text-accent-600">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}
