/**
 * Finds the quoted strings in an error's text: a place, a search, a name. Where a quote could end in
 * two places, everything from the text's first quote on counts as quoted, so nothing of it is kept.
 */

/** Each opening quote and what may close it. */
const CLOSERS: Readonly<Record<string, string>> = {
  '"': '"',
  "'": "'",
  '`': '`',
  '“': '”',
  '„': '“”',
  '‘': '’',
  '‚': '‘’',
  '«': '»',
  '‹': '›',
  '「': '」',
  '『': '』',
  '《': '》',
  '〈': '〉',
  '＂': '＂',
  '＇': '＇',
};

const QUOTE = /["'`“”„‟‘’‚‛«»‹›「」『』《》〈〉＂＇]/;
const LETTER = /[\p{L}\p{M}\p{N}_]/u;

/** What follows the apostrophe of "can't" and "it's". */
const CONTRACTED = /^(?:t|s|re|ve|ll|d|m)(?![\p{L}\p{N}_'’])/iu;

export const isLetter = (character = ''): boolean => LETTER.test(character);

const isApostrophe = (character: string): boolean => character === "'" || character === '’';

const isContraction = (text: string, at: number): boolean =>
  isApostrophe(text[at]) && isLetter(text[at - 1]) && CONTRACTED.test(text.slice(at + 1, at + 5));

/** Where the quote that opens at `open` closes, or -1 where that isn't certain. */
function closeOf(text: string, open: number): number {
  const closers = CLOSERS[text[open]] ?? '';
  const isOpening = !isLetter(text[open - 1]) && /\S/.test(text[open + 1] ?? '');
  if (!closers || !isOpening) return -1;
  for (let at = open + 1; at < text.length; at += 1) {
    if (!closers.includes(text[at]) || text[at - 1] === '\\') continue;
    if (isLetter(text[at + 1])) {
      // 'St. Mary's' goes on; "{"name"… is JSON quoted with its own quotes in.
      if (isApostrophe(text[at]) && isLetter(text[at - 1])) continue;
      return -1;
    }
    // 'Teachers' Village' may not be over yet.
    const isPlural = isApostrophe(text[at]) && /s/i.test(text[at - 1]);
    return isPlural && /^\s/.test(text.slice(at + 1)) && isLetter(text[at + 2]) ? -1 : at;
  }
  return -1;
}

/** `text` with every quoted string made `replacement`, its quotes included. */
export function replaceQuoted(text: string, replacement: string): string {
  let kept = '';
  let keptTo = 0;
  let first = -1;
  let at = 0;
  while (at < text.length) {
    if (QUOTE.test(text[at]) && !isContraction(text, at)) {
      if (first < 0) first = at;
      const close = closeOf(text, at);
      if (close < 0) return text.slice(0, first) + replacement;
      kept += text.slice(keptTo, at) + replacement;
      keptTo = close + 1;
      at = close;
    }
    at += 1;
  }
  return kept + text.slice(keptTo);
}
