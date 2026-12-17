import type { ExpressionSpecification } from 'maplibre-gl';

/*
 * Manila's barangays, and Caloocan's and Pasay's, are mostly numbered: OpenStreetMap names them
 * "Barangay 165" or "Barangay 663-A", hundreds in Tondo and Sampaloc alone. In spaced capitals
 * they crowd out the street names a commuter steers by, and tell a commuter less than a street
 * does, so Monochrome names none of them (basemap-name-tiers.ts). A barangay with a name of its
 * own (Gagalangin, Intramuros) and the districts (Tondo, Sampaloc) keep theirs.
 */

const PREFIX = 'Barangay ';

/** The name Positron's place labels write for a place in the Latin script: English, else its own. */
const NAME: ExpressionSpecification = [
  'to-string',
  ['coalesce', ['get', 'name_en'], ['get', 'name']],
];

/** Whether a place is named "Barangay " and a number. */
const IS_NUMBERED_BARANGAY: ExpressionSpecification = [
  'all',
  ['>', ['length', NAME], PREFIX.length],
  ['==', ['slice', NAME, 0, PREFIX.length], PREFIX],
  ['in', ['slice', NAME, PREFIX.length, PREFIX.length + 1], '0123456789'],
];

/** A place name layer's `filter`, the numbered barangays left out. */
export function withoutNumberedBarangays(filter: ExpressionSpecification): ExpressionSpecification {
  return ['all', ['!', IS_NUMBERED_BARANGAY], filter];
}
