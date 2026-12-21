import * as z from 'zod/mini';

/** The plain glyph before a row's name: what kind of thing it is (Studio search proposal, Parts). */
export const searchIconKindSchema = z.enum([
  'terminal',
  'hintuan',
  'station',
  'ferry',
  'city',
  'barangay',
  'place',
  'street',
  'pin',
]);
export type SearchIconKind = z.infer<typeof searchIconKindSchema>;

/** What a result row, a recent search and the picked card say of one result. */
export interface SearchRowFacts {
  icon: SearchIconKind;
  /** The name, where the typed text is bold. */
  label: string;
  /** The line under it: its kind, and the name that matched when it is not the label. */
  detail: string;
  /** A station's line ("LRT-2"), on a badge after the name; null for anything else. */
  line: string | null;
  /** A word after the name from the caller: the studio's "Draft". */
  note: string | null;
}
