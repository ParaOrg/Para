// What a public issue may hold of an error report (docs/adr/0020). Anyone can send a report, so
// every value of one is a stranger's text: shown as one of a fixed list, a number or an
// identifier, or inside a fence it can't close. Pure.

import { ERROR_KINDS, ERROR_PAGES } from './error-values.mjs';

// As the scrub cuts them (src/shared/utils/error-scrub.ts), and again here: a row may be older.
const MESSAGE_MAX = 300;
const FRAMES_MAX = 5;
const FRAME_MAX = 200;

/** An error's fingerprint, or null for anything that isn't one. */
export function fingerprintOf(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}$/.test(value) ? value : null;
}

/** `value` if it is one of `list`, else `other`. */
export function oneOf(list, value) {
  return list.includes(value) ? value : 'other';
}

/**
 * The error's name, if it is an identifier. The Worker allows a dot too, but `evil.com` is then a
 * name, and a phone's notification makes a link of it.
 */
function nameOf(value) {
  return typeof value === 'string' && /^[A-Za-z_$][A-Za-z0-9_$]{0,59}$/.test(value)
    ? value
    : 'Error';
}

/** `public-map boundary TypeError`: an error in fixed words. */
export function errorLabel({ page, kind, name }) {
  return `${oneOf(ERROR_PAGES, page)} ${oneOf(ERROR_KINDS, kind)} ${nameOf(name)}`;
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

/** An example's message and its stack's first frames, in a code block. */
export function exampleBlock({ message, stack }) {
  const words = plain(String(message ?? '').slice(0, MESSAGE_MAX)).trim() || '(no message)';
  const frames = plain(String(stack ?? ''))
    .split('\n')
    .filter((line) => line.trim())
    .slice(0, FRAMES_MAX)
    .map((line) => plain(line.slice(0, FRAME_MAX)));
  return fenced([words, ...frames].join('\n'));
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
