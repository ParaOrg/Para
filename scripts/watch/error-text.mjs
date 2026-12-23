// What a public issue may hold of an error report (docs/adr/0020). Anyone can send a report, so
// every value of one is a stranger's text: shown as one of a fixed list, a number or an
// identifier, or inside a fence it can't close. Pure.

import { KNOWN_NAMES } from './error-names.mjs';
import { ERROR_KINDS, ERROR_PAGES } from './error-values.mjs';

// As the scrub cuts them (src/shared/utils/error-scrub.ts), and again here: a row may be older.
const MESSAGE_MAX = 300;
const MESSAGES_MAX = 3;
const NAME_MAX = 60;
const FRAMES_MAX = 5;
const FRAME_MAX = 200;

/**
 * An error's fingerprint, or null for anything that isn't one: 32 hex characters, long enough that
 * nobody can write a message that shares a real error's.
 */
export function fingerprintOf(value) {
  return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value) ? value : null;
}

/** A fingerprint's start, for a title. Two are only ever matched whole. */
export const shortFingerprint = (fingerprint) => fingerprint.slice(0, 12);

/** `value` if it is one of `list`, else `other`. */
export function oneOf(list, value) {
  return list.includes(value) ? value : 'other';
}

/** `public-map boundary TypeError`: an error in fixed words, `Error` for a name not known. */
export function errorLabel({ page, kind, name }) {
  return `${oneOf(ERROR_PAGES, page)} ${oneOf(ERROR_KINDS, kind)} ${KNOWN_NAMES.includes(name) ? name : 'Error'}`;
}

/**
 * Report text that names nobody and hides nothing: no `@`, no comment that could pass for an
 * issue's own marker, and no character that is invisible or turns the text around.
 */
function plain(text) {
  return text
    .replace(/\r\n?|[\v\f\u0085\u2028\u2029]/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[^\P{C}\n]/gu, '')
    .replaceAll('@', '\uFF20')
    .replaceAll('<!--', '<! --');
}

/** `text` in a code block whose fence is longer than any run of backticks in it. */
function fenced(text) {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return [fence, text, fence].join('\n');
}

/** Text cut and made plain, or empty. */
const cut = (value, max) => plain(String(value ?? '').slice(0, max)).trim();

/**
 * An error's name, its commonest messages and the first frames of its commonest stack, in a code
 * block.
 */
export function exampleBlock({ name, messages, stacks }) {
  const words = [messages]
    .flat()
    .slice(0, MESSAGES_MAX)
    .map((message) => cut(message, MESSAGE_MAX))
    .filter(Boolean);
  const frames = plain(String([stacks].flat()[0] ?? ''))
    .split('\n')
    .filter((line) => line.trim())
    .slice(0, FRAMES_MAX)
    .map((line) => plain(line.slice(0, FRAME_MAX)));
  const lines = [cut(name, NAME_MAX) || 'Error', ...(words.length ? words : ['(no message)'])];
  return fenced([...lines, ...frames].join('\n'));
}

/** The commit a page was built from, or `unknown`. */
export function buildOf(value) {
  return typeof value === 'string' && /^[0-9a-z-]{1,16}$/.test(value) ? value : 'unknown';
}

/** A value outside the fence, as code, so GitHub makes no link or emphasis of it. */
export const code = (value) => `\`${value}\``;

/**
 * Text for the run's log, where a line that starts with `::`, or holds `##[`, is a command to the
 * runner.
 */
export function logText(text) {
  return text
    .split(/\r\n?|\n/)
    .map((line) => `| ${line.replaceAll('##[', '## [')}`)
    .join('\n');
}
