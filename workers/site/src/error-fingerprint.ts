import type { ErrorNote } from '../../../src/shared/lib/error-report-schema';
import { replaceQuoted } from '../../../src/shared/utils/quoted-text';

/**
 * What makes two reports the same bug: the page, the kind, the name and the message, with its
 * numbers and quoted strings levelled. Not the stack: its names and line numbers change with every
 * build, and one bug stays one fingerprint across releases.
 */

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** FNV-1a, 32 bits, as 8 hex characters. */
function fnv1a(text: string): string {
  let hash = FNV_OFFSET;
  for (const byte of new TextEncoder().encode(text)) hash = Math.imul(hash ^ byte, FNV_PRIME);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * A run of digits is one 0, and so is the scrub's `<n>`: 9 and 10 seconds are the same bug. React's
 * number stays: production React says every error in the same words, and only its public code tells
 * one from another.
 */
const levelled = (message: string): string =>
  replaceQuoted(message, "''").replace(
    /(Minified React error #\d+)|<n>|\d+/g,
    (_, reactError?: string) => reactError ?? '0',
  );

export function errorFingerprint({
  page,
  kind,
  name,
  message,
}: Pick<ErrorNote, 'page' | 'kind' | 'name' | 'message'>): string {
  return fnv1a([page, kind, name, levelled(message)].join('|'));
}
