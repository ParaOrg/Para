import { foldForSearch } from '@/features/routes/model/place-search';

/*
 * How the street search reads a street's name and a query: place search's fold (case, accents and
 * punctuation gone), a lone letter joined to its number ("C-5" is "c5"), then the short forms
 * OpenStreetMap's Philippine street names use written out, so "Gen. Luna St." and "General Luna
 * Street" are one name. The street files are built with these same rules
 * (scripts/search/streets.mjs), so the files a name is kept in and the file a query reads agree.
 */

/** Short forms written out wherever they stand in a name. */
const LONG_FORMS: Readonly<Record<string, string>> = {
  ave: 'avenue',
  av: 'avenue',
  blvd: 'boulevard',
  rd: 'road',
  ext: 'extension',
  hwy: 'highway',
  ln: 'lane',
  sto: 'santo',
  sta: 'santa',
  gen: 'general',
  pres: 'president',
  sen: 'senator',
  col: 'colonel',
  gov: 'governor',
  mt: 'mount',
  brgy: 'barangay',
  bgy: 'barangay',
};

/** Short forms that mean one word first in a name and another after it: "St. Paul", "Mabini St." */
const PLACED_FORMS: Readonly<Record<string, { first: string; later: string }>> = {
  st: { first: 'saint', later: 'street' },
  dr: { first: 'doctor', later: 'drive' },
};

/** Words that say what kind of road it is, not which: no file is kept under them. */
const ROAD_WORDS: ReadonlySet<string> = new Set([
  'street',
  'avenue',
  'road',
  'boulevard',
  'drive',
  'extension',
  'highway',
  'lane',
  'alley',
]);

/** A file's key: a word's first two letters or digits. */
const KEY = /^[a-z0-9]{2}/;

const longForm = (word: string, isFirst: boolean): string => {
  const placed = PLACED_FORMS[word];
  if (placed) return isFirst ? placed.first : placed.later;
  return LONG_FORMS[word] ?? word;
};

/** The folded words, a lone letter joined to the number after it ("c 5" is "c5"). */
const wordsOf = (text: string): string[] =>
  foldForSearch(text)
    .replace(/(^| )([a-z]) (\d+)(?= |$)/g, '$1$2$3')
    .split(' ')
    .filter((word) => word !== '');

/** A street's name as the street search compares it: folded, its short forms written out. */
export function foldStreetName(name: string): string {
  return wordsOf(name)
    .map((word, index) => longForm(word, index === 0))
    .join(' ');
}

/**
 * The forms a query is tried in: written out in full, and, when its last word is a short form the
 * editor may still be typing ("gen" for "Geneva"), also with that word as typed.
 */
export function streetQueryForms(query: string): string[] {
  const words = wordsOf(query);
  if (words.length === 0) return [];
  const full = words.map((word, index) => longForm(word, index === 0));
  const typed = [...full.slice(0, -1), words[words.length - 1]];
  const forms = [full.join(' '), typed.join(' ')];
  return forms[0] === forms[1] ? [forms[0]] : forms;
}

const keysOf = (words: readonly string[]): string[] =>
  words.flatMap((word) => KEY.exec(word)?.[0] ?? []);

/**
 * The files a folded name is kept in: each of its words' first two letters, its road words left
 * out unless no other word has two letters ("Road 1").
 */
export function streetNameKeys(folded: string): string[] {
  const words = folded.split(' ');
  const keys = keysOf(words.filter((word) => !ROAD_WORDS.has(word)));
  return [...new Set(keys.length > 0 ? keys : keysOf(words))];
}

/**
 * The one file a query form is looked for in, or null when it has no word of two letters: its first
 * word a name would be kept under. A name the form matches from a word's start holds every word of
 * the form, the last perhaps half typed, so it is in that word's file.
 */
export function streetQueryKey(form: string): string | null {
  const words = form.split(' ');
  return keysOf(words.filter((word) => !ROAD_WORDS.has(word)))[0] ?? keysOf(words)[0] ?? null;
}
