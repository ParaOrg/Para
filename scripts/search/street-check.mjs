// What is wrong with the street files streets.mjs is about to write, one short line each, and their
// sizes as a browser fetches them. A problem fails the build; a big file is only named, so the keys
// can be split finer (street-file.mjs).

import { ATTRIBUTION, LICENSE } from '../establishments/establishment-file.mjs';
import {
  BIG_FILE_GZIP_BYTES,
  FEWEST_STREETS,
  STREET_FILE_MAX_GZIP_BYTES,
  STREET_FILE_SCHEMA,
  gzipBytes,
} from './street-file.mjs';

const KEY = /^[a-z0-9]{2}$/;

const isIndex = (value, places) => Number.isInteger(value) && value >= -1 && value < places.length;

/** What is wrong with one row of a key's file, or null. */
function rowProblem(row, places) {
  if (!Array.isArray(row) || (row.length !== 11 && row.length !== 12)) return 'is not a street row';
  const [id, name, roadSize, city, barangay, west, south, east, north, lng, lat, others] = row;
  if (typeof id !== 'string' || !/^w\d+$/.test(id)) return 'has no way id';
  if (typeof name !== 'string' || name.trim() === '') return 'has no name';
  if (![0, 1, 2].includes(roadSize)) return 'has no road size';
  if (!isIndex(city, places) || !isIndex(barangay, places)) return 'names a place not listed';
  if (!(west <= lng && lng <= east && south <= lat && lat <= north))
    return 'has its point off its box';
  if (
    others !== undefined &&
    !(Array.isArray(others) && others.every((o) => typeof o === 'string'))
  )
    return 'has other names that are not names';
  return null;
}

/** The problems with one key's file. */
function fileProblems(name, text, key) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return [`${name} is not JSON.`];
  }
  const problems = [];
  if (file.schema !== STREET_FILE_SCHEMA) problems.push(`${name}: its schema is not 1.`);
  if (file.attribution !== ATTRIBUTION) problems.push(`${name}: its attribution is wrong.`);
  if (file.key !== key) problems.push(`${name}: it says it is “${file.key}”.`);
  const places = Array.isArray(file.places) ? file.places : [];
  if (!Array.isArray(file.streets) || file.streets.length === 0)
    return [...problems, `${name}: it holds no streets.`];
  const bad = file.streets.map((row) => rowProblem(row, places)).filter(Boolean);
  if (bad.length > 0) problems.push(`${name}: ${bad.length} rows, the first ${bad[0]}.`);
  const gzip = gzipBytes(text);
  if (gzip > STREET_FILE_MAX_GZIP_BYTES) problems.push(`${name}: ${gzip} bytes gzipped.`);
  return problems;
}

/** Every problem with the files (by name, as streetFiles gives them); none when they are sound. */
export function streetFilesProblems(files) {
  const indexText = files.get('index.json');
  if (!indexText) return ['There is no index.json.'];
  const index = JSON.parse(indexText);
  const problems = [];
  if (index.schema !== STREET_FILE_SCHEMA) problems.push('The index’s schema is not 1.');
  if (index.license !== LICENSE || index.attribution !== ATTRIBUTION)
    problems.push('The index’s licence or attribution is wrong.');
  if (!(index.streets >= FEWEST_STREETS))
    problems.push(`${index.streets} streets is fewer than the ${FEWEST_STREETS} expected.`);
  for (const key of index.keys) {
    const name = `${key}.json`;
    if (!KEY.test(key)) problems.push(`The key “${key}” is not two letters or digits.`);
    else if (!files.has(name)) problems.push(`There is no ${name}.`);
    else problems.push(...fileProblems(name, files.get(name), key));
  }
  if (files.size !== index.keys.length + 1) problems.push('A file is not in the index.');
  return problems;
}

/** The files' sizes as lines for the build's log: the whole, the median and the largest, and the big. */
export function streetSizeLines(files) {
  const sizes = [...files]
    .filter(([name]) => name !== 'index.json')
    .map(([name, text]) => ({ name, raw: Buffer.byteLength(text), gzip: gzipBytes(text) }))
    .sort((a, b) => a.gzip - b.gzip);
  const kb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;
  const total = (field) => sizes.reduce((sum, size) => sum + size[field], 0);
  const largest = sizes[sizes.length - 1];
  const lines = [
    `${sizes.length} street files: ${kb(total('raw'))} raw, ${kb(total('gzip'))} gzipped in all.`,
    `Index: ${kb(Buffer.byteLength(files.get('index.json')))} raw.`,
    `Median ${kb(sizes[Math.floor(sizes.length / 2)].gzip)} gzipped; the largest ${largest.name}, ${kb(largest.raw)} raw, ${kb(largest.gzip)} gzipped.`,
  ];
  for (const big of sizes.filter((size) => size.gzip > BIG_FILE_GZIP_BYTES))
    lines.push(`Big: ${big.name} is ${kb(big.gzip)} gzipped; split its key finer.`);
  return lines;
}
