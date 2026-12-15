// The studio's street files (scripts/search/streets.mjs writes them, the studio's search reads them:
// src/features/studio/maps/street-files.ts): an index, and one file per key, the first two letters
// of a word of a street's name (street-names.ts), holding every street with such a word. A search
// reads the one file its query needs, so no read is more than a small part of the whole.

import { gzipSync } from 'node:zlib';

import { foldStreetName, streetNameKeys } from '../../src/features/studio/maps/street-names.ts';
import { ATTRIBUTION, LICENSE } from '../establishments/establishment-file.mjs';

export const STREET_DIRECTORY = 'public/data/search/v1/streets';
export const STREET_FILE_SCHEMA = 1;
/** Fewer streets than this means a filter or an extract broke, not that the streets went. */
export const FEWEST_STREETS = 50_000;
/** A file the build says is big (a search reads it whole): past this, split the keys finer. */
export const BIG_FILE_GZIP_BYTES = 400 * 1024;
/** A file past this fails the build: something went wrong, not a big file. */
export const STREET_FILE_MAX_GZIP_BYTES = 1024 * 1024;

const round = (value, toward) => Math[toward](value * 1e5) / 1e5;

export const streetHeader = (extractAt) => ({
  license: LICENSE,
  attribution: ATTRIBUTION,
  license_note:
    'Derived from OpenStreetMap data, which is available under the Open Database License ' +
    '(https://opendatacommons.org/licenses/odbl/1-0/), for the studio’s search only. Keep the ' +
    'attribution with any copy or anything made from it.',
  source: 'https://www.openstreetmap.org',
  extract_at: extractAt,
});

/** The keys a street is kept under: those of its name and of its other names. */
export const keysOfStreet = ({ name, otherNames }) => [
  ...new Set([name, ...otherNames].flatMap((term) => streetNameKeys(foldStreetName(term)))),
];

/** A street's row in a file, its city and barangay as indices into the file's `places`. */
function rowOf(street, placeIndex) {
  const lngs = street.positions.map(([lng]) => lng);
  const lats = street.positions.map(([, lat]) => lat);
  const row = [
    street.id,
    street.name,
    street.roadSize,
    placeIndex(street.city),
    placeIndex(street.barangay),
    round(Math.min(...lngs), 'floor'),
    round(Math.min(...lats), 'floor'),
    round(Math.max(...lngs), 'ceil'),
    round(Math.max(...lats), 'ceil'),
    round(street.point[0], 'round'),
    round(street.point[1], 'round'),
  ];
  return street.otherNames.length > 0 ? [...row, street.otherNames] : row;
}

/**
 * One key's file: the credit, the places its streets name, and a street per line. The extract's date
 * is the index's alone, so a file whose streets did not change stays the same, byte for byte.
 */
export function streetFileText(key, streets) {
  const places = [
    ...new Set(streets.flatMap(({ city, barangay }) => [city, barangay]).filter(Boolean)),
  ].sort();
  const at = new Map(places.map((place, index) => [place, index]));
  const rows = streets
    .map((street) => rowOf(street, (place) => (place ? at.get(place) : -1)))
    .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
  const head = JSON.stringify({
    schema: STREET_FILE_SCHEMA,
    license: LICENSE,
    attribution: ATTRIBUTION,
    key,
    places,
  });
  return `${head.slice(0, -1)},\n"streets":[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`;
}

/**
 * Every file's text by its name: the index (the credit, the count and the keys) and one file per
 * key. Each street is `{ id, name, otherNames, roadSize, city, barangay, positions, point }`, its
 * city and barangay their names or null.
 */
export function streetFiles(streets, extractAt) {
  const byKey = new Map();
  for (const street of streets) {
    for (const key of keysOfStreet(street)) {
      const held = byKey.get(key);
      if (held) held.push(street);
      else byKey.set(key, [street]);
    }
  }
  const keys = [...byKey.keys()].sort();
  const index = { schema: STREET_FILE_SCHEMA, ...streetHeader(extractAt), streets: streets.length };
  // The keys on one line: hundreds of them, each a file's name.
  const head = JSON.stringify(index, null, 2).slice(0, -2);
  const files = new Map([['index.json', `${head},\n  "keys": ${JSON.stringify(keys)}\n}\n`]]);
  for (const key of keys) files.set(`${key}.json`, streetFileText(key, byKey.get(key)));
  return files;
}

/** The gzipped size of a text, as a browser would fetch it. */
export const gzipBytes = (text) => gzipSync(Buffer.from(text), { level: 9 }).length;
