import type { ExpressionSpecification } from 'maplibre-gl';

/*
 * Manila's barangays, and Caloocan's and Pasay's, are mostly numbered: OpenStreetMap names them
 * "Barangay 165" or "Barangay 663-A", some by the number alone ("386", "743 Zone 80"), hundreds
 * in Tondo and Sampaloc alone. In spaced capitals they crowd out the street names a commuter
 * steers by, and tell a commuter less than a street does, so Monochrome names none of them
 * (basemap-name-tiers.ts). A barangay with a name of its own (Gagalangin, Intramuros) and the
 * districts (Tondo, Sampaloc) keep theirs.
 */

const PREFIX = 'Barangay ';
const DIGITS = '0123456789';

/** The name Positron's place labels write for a place in the Latin script: English, else its own. */
const NAME: ExpressionSpecification = [
  'to-string',
  ['coalesce', ['get', 'name_en'], ['get', 'name']],
];

/** Whether the name's character at `at` is a digit (`in` would find an empty one in DIGITS). */
const isDigitAt = (at: number): ExpressionSpecification => [
  'all',
  ['>', ['length', NAME], at],
  ['in', ['slice', NAME, at, at + 1], DIGITS],
];

/** Whether a place is named by a number: "Barangay " and a number, or the number first. */
const IS_NUMBERED_BARANGAY: ExpressionSpecification = [
  'any',
  isDigitAt(0),
  ['all', ['==', ['slice', NAME, 0, PREFIX.length], PREFIX], isDigitAt(PREFIX.length)],
];

/** A place name layer's `filter`, the numbered barangays left out. */
export function withoutNumberedBarangays(filter: ExpressionSpecification): ExpressionSpecification {
  return ['all', ['!', IS_NUMBERED_BARANGAY], filter];
}
