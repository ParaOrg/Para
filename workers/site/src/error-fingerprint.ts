import type { ErrorNote } from '../../../src/shared/lib/error-report-schema';
import { replaceQuoted } from '../../../src/shared/utils/quoted-text';

/**
 * What makes two reports the same bug: the page, the kind, the name and the message, with its
 * numbers and quoted strings levelled. Not the stack: its names and line numbers change with every
 * build, and one bug stays one fingerprint across releases.
 */

/** 128 bits: well inside Analytics Engine's 96 bytes for an index, and too many to match by search. */
const HEX_LENGTH = 32;

/**
 * The start of SHA-256, as hex. Not a shorter or simpler hash: anyone can send a report, and one
 * made to share a real error's fingerprint would hide that error behind it.
 */
async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0'));
  return hex.join('').slice(0, HEX_LENGTH);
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
}: Pick<ErrorNote, 'page' | 'kind' | 'name' | 'message'>): Promise<string> {
  // As JSON, so that no value can move the boundary between two fields.
  return sha256(JSON.stringify([page, kind, name, levelled(message)]));
}
