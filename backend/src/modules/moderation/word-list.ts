/**
 * Words that send a listing to staff review. Edit freely: add new slang as you see it.
 *
 * - WHOLE_WORDS only match a complete word ("ass" flags "ass", never "class" or "glass").
 * - ROOTS match anywhere inside a word, for words that get glued together
 *   ("bloodclaat", "rassclaat", "fuckery"). Only put roots here that never appear inside
 *   innocent words.
 *
 * Text is lower-cased and common look-alike characters are swapped back before matching
 * (0→o, 1→i, 3→e, 4→a, 5→s, 7→t, @→a, $→s), so "sh1t" and "b0mbo" are caught too.
 */
export const WHOLE_WORDS = [
  // English
  'ass',
  'arse',
  'asshole',
  'bastard',
  'bitch',
  'bitches',
  'bollocks',
  'cunt',
  'dick',
  'dickhead',
  'fag',
  'faggot',
  'nigga',
  'nigger',
  'piss',
  'prick',
  'pussy',
  'shit',
  'shitty',
  'bullshit',
  'slut',
  'twat',
  'whore',
  'wanker',
  // Jamaican
  'bumbo',
  'bombo',
  'rass',
  'raas',
  'rhaatid',
  'raatid',
  'batty',
  'battyman',
  'battybwoy',
  'chichiman',
  'pussyhole',
  'pussyclaat',
] as const;

export const ROOTS = [
  'fuck',
  'fuk',
  'fck',
  'motherfuck',
  'claat',
  'klaat',
  'clart',
  'claht',
  'bloodclot',
  'bumboclot',
  'bomboclot',
  'rassclot',
  'pussyhole',
  'battyman',
] as const;
