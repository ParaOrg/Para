/** A piece of a result's name: the part the typed text matched is bold. */
export interface NamePart {
  text: string;
  isMatch: boolean;
}

/** One character as the match compares it: accents dropped, lower case ("É" is "e"). */
const foldChar = (char: string): string =>
  char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * A name cut where the typed text first appears in it, ignoring case, accents and the spaces
 * around the text, so the row can bold it ("Araneta Center–**Cubao**"). A name the text matched
 * only by a typo or another of its names has no such part: it comes back whole, nothing bold.
 */
export function nameParts(name: string, typed: string): NamePart[] {
  const query = [...typed.trim()].map(foldChar).join('');
  const chars = [...name];
  const folded = chars.map(foldChar);
  const at = query === '' ? -1 : findFolded(folded, query);
  if (at < 0) return [{ text: name, isMatch: false }];
  const end = endOf(folded, at, query.length);
  return [
    { text: chars.slice(0, at).join(''), isMatch: false },
    { text: chars.slice(at, end).join(''), isMatch: true },
    { text: chars.slice(end).join(''), isMatch: false },
  ].filter((part) => part.text !== '');
}

/** Where the folded query starts among the name's folded characters, or -1. */
function findFolded(folded: readonly string[], query: string): number {
  for (let start = 0; start < folded.length; start++) {
    if (folded[start] === '') continue;
    let joined = '';
    for (let index = start; index < folded.length && joined.length < query.length; index++) {
      joined += folded[index];
    }
    if (joined.startsWith(query)) return start;
  }
  return -1;
}

/** The character after the match: as many characters as it takes to spell the query. */
function endOf(folded: readonly string[], start: number, length: number): number {
  let spelled = 0;
  let index = start;
  while (index < folded.length && spelled < length) spelled += folded[index++].length;
  // A combining accent after the last letter belongs to it.
  while (index < folded.length && folded[index] === '') index++;
  return index;
}
