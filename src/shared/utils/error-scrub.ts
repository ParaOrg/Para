import { isLetter, replaceQuoted } from './quoted-text';

/**
 * Takes out of an error's text whatever could say who or where the commuter is, or what they looked
 * at or typed. The page runs it before a report is queued, and the Worker again, since it never
 * trusts the page. Where it can't tell, it takes out more. It can't know a place's name written with
 * no quotes, so a message is safe only if whoever throws it uses fixed words too.
 *
 * Pure: no DOM. Each pattern's time grows with the text's length alone, and none looks behind:
 * Safari before 16.4 refuses the whole script for a lookbehind.
 */

/** The most characters of a message that a report holds. */
export const MESSAGE_MAX = 300;

/** Longer text is cut before it is scrubbed. */
const SCRUBBED_MAX = 2000;

const ENDINGS = ').,;:]';
const NUMBER_PARTS = ' \n\t\u00a0()+-.,;0123456789';

const SCHEME = /[a-z][a-z\d+.-]{0,30}:\/\//i;
const OWN_ASSET = /^(\/assets\/[\w.-]+\.[a-z][a-z\d]{1,4})(?:[?#][^\s:]*)?((?::\d{1,7}){0,2})$/i;

/** A web token, or a long word that may be a key or an id: it is one if it has a digit. */
const OPAQUE = /eyJ[\w-]*(?:\.[\w-]*)+|[\w-]{20,}(?:\.[\w-]+)*/g;

/**
 * In order: this site's own script, kept with its line; seven or more digits spaced as a phone number
 * is; numbers with decimals, near each other or alone; five or more digits.
 */
const NUMBERS =
  /(\/assets\/[\w.-]+\.[a-z][a-z\d]{1,4}(?::\d{1,7}){0,2})|[-+(]{0,2}\d(?:[ \u00a0().\u2010-\u2015-]{0,3}\d){6,}|([-+]?\d+[.,]\d+(?:\D{1,15}?[-+]?\d+[.,]\d+)*(?:e[-+]?\d+)?)|[-+]?\d{5,}/gi;

function trimEnd(text: string, characters: string): string {
  let end = text.length;
  while (end > 0 && characters.includes(text[end - 1])) end -= 1;
  return text.slice(0, end);
}

/** A script of this site's, as `/assets/file.js:line:column`, or null for any other address. */
export function ownAsset(address: string, ownOrigin: string): string | null {
  const isOwn = address.startsWith(`${ownOrigin}/`);
  const match = OWN_ASSET.exec(isOwn ? address.slice(ownOrigin.length) : address);
  return match ? `${match[1]}${match[2]}` : null;
}

/** An address with its scheme, cut to its origin. */
function scrubAddress(address: string, ownOrigin: string): string {
  const own = ownAsset(address, ownOrigin);
  if (own) return own;
  const origin = /^([a-z][a-z\d+.-]*:\/\/)(?:[^/?#]*@)?([\w.:[\]<>-]*)/i.exec(address);
  return `${origin?.[1] ?? ''}${origin?.[2] ?? ''}`;
}

/** A word with a path in it, cut to the path's first segment. `text/html` and `and/or` are none. */
function scrubPath(word: string, ownOrigin: string): string {
  const slash = word.search(/[/\\]/);
  if (slash < 0) return word;
  const before = word.slice(0, slash);
  const path = word.slice(slash);
  if (isLetter(word[slash - 1])) return /^\/[\w-]+$/.test(path) ? word : before;
  return before + (ownAsset(path, ownOrigin) ?? /^\/{1,2}[^/?#]*/.exec(path)?.[0] ?? '');
}

const scrubOpaque = (word: string): string =>
  word.replace(OPAQUE, (found) => (/\d/.test(found) || found.startsWith('eyJ') ? '<id>' : found));

function scrubWord(word: string, ownOrigin: string): string {
  // The punctuation of the sentence around it: "(see https://react.dev/errors/418)."
  const bare = trimEnd(word, ENDINGS);
  const end = word.slice(bare.length);
  const scheme = SCHEME.exec(bare);
  if (scheme) {
    const before = scrubWord(bare.slice(0, scheme.index), ownOrigin);
    return before + scrubAddress(bare.slice(scheme.index), ownOrigin) + end;
  }
  if (/[^\s][@＠]./.test(bare)) return `<email>${end}`;
  if (/(?:^|[^a-z])data:./i.test(bare)) return 'data:';
  const query = bare.search(/[?#]/);
  const address = query >= 0 && bare.includes('=', query) ? bare.slice(0, query) : bare;
  const path = scrubPath(address, ownOrigin);
  return (path.includes('/assets/') ? path : scrubOpaque(path)) + end;
}

/**
 * Numbers near each other may be a latitude and a longitude, so they go at two decimals, about a
 * kilometre; one alone goes at three.
 */
const isPlace = (numbers: string): boolean =>
  (/\d[.,]\d+\D+\d/.test(numbers) ? /[.,]\d{2}/ : /[.,]\d{3}/).test(numbers);

/** `text` without its coordinates, phone numbers and long numbers. */
export const scrubNumbers = (text: string): string =>
  text.replace(NUMBERS, (found, asset?: string, decimals?: string) =>
    asset || (decimals && !isPlace(decimals)) ? found : '<n>',
  );

function cutLong(text: string): string {
  if (text.length <= SCRUBBED_MAX) return text;
  const cut = text.slice(0, SCRUBBED_MAX);
  const space = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('\n'), 0);
  // Half a phone number or a coordinate would pass for a short number.
  return trimEnd(cut.slice(0, space), NUMBER_PARTS);
}

/** An error's message, scrubbed and cut. `ownOrigin` is the page's: `https://para.ph`. */
export function scrubMessage(message: string, ownOrigin: string): string {
  const words = replaceQuoted(cutLong(message), '"…"').replace(/\S+/g, (word) =>
    scrubWord(word, ownOrigin),
  );
  const cut = scrubNumbers(words).slice(0, MESSAGE_MAX);
  // Half of a "…" would read as an open quote when the Worker scrubs it again.
  return cut.split('"').length % 2 ? cut : cut.slice(0, cut.lastIndexOf('"'));
}
