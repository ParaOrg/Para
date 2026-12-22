/**
 * Takes out of an error's text whatever could say who or where the commuter is, or what they looked
 * at or typed. The page runs it before a report is queued, and the Worker again, since it never
 * trusts the page; scrubbing twice gives the same text. Pure: no DOM and no imports. No lookbehind
 * in a pattern: Safari before 16.4 refuses the whole script for one.
 */

/** The most characters of a message, and of a stack, that a report holds. */
export const MESSAGE_MAX = 300;
export const STACK_MAX = 2000;
const STACK_FRAMES_MAX = 12;

/** Longer text is cut before it is scrubbed, at a space so no half of an id or number is left. */
const SCRUBBED_MAX = 2000;
const FRAME_LINE_MAX = 500;
const FRAME_NAME_MAX = 60;

/** Where a frame's path was. */
const ELSEWHERE = '<other>';

/**
 * A quoted string, in any of the three quotes, or a contraction ("can't"), whose apostrophe opens
 * none. A quote closes only where no letter follows, so the one in 'St. Mary's' doesn't, and one
 * that never closes runs to the end: more is taken out rather than less.
 */
const QUOTED = /([a-z]'(?:t|s|re|ve|ll|d|m)(?![\w']))|(["'`])[^]*?(?:\2(?!\w)|$)/gi;

/**
 * The JSON a browser quotes back as it was, its own quotes unescaped: from the first quote not
 * already scrubbed to the last.
 */
const QUOTED_JSON = /^((?:[^"]|"…")*)"[^]*"(\.{0,3} is not valid JSON)/;

/** An address with its scheme; this site's own asset; a query; an email; a UUID; a long number. */
const TELLING =
  /[a-z][a-z\d+.-]*:\/\/\S+|\/assets\/[\w.-]+\.[a-z][a-z\d]{1,4}(?::\d{1,7}){0,2}|data:\S+|[?#][^\s=]*=\S*|[^\s@<>()"]+@[^\s@<>()"]+\.[a-z]{2,}|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}|[-+]?\d+[.,]\d{4,}(?:e[-+]?\d+)?|[-+]?\d{5,}(?:\.\d+)?/gi;

const OWN_ASSET = /^(\/assets\/[\w.-]+\.[a-z][a-z\d]{1,4})(?:[?#][^\s:]*)?((?::\d{1,7}){0,2})$/i;

/** A script of this site's, as `/assets/file.js:line:column`, or null for any other address. */
function ownAsset(address: string, ownOrigin: string): string | null {
  const isOwn = address.startsWith(`${ownOrigin}/`);
  const match = OWN_ASSET.exec(isOwn ? address.slice(ownOrigin.length) : address);
  return match ? `${match[1]}${match[2]}` : null;
}

function scrubAddress(address: string, ownOrigin: string): string {
  // The punctuation of the sentence around it: "(see https://react.dev/errors/418)."
  const end = /[).,;:]*$/.exec(address)?.[0] ?? '';
  const bare = address.slice(0, address.length - end.length);
  const own = ownAsset(bare, ownOrigin);
  if (own) return own + end;
  const origin = /^([a-z][a-z\d+.-]*:\/\/)(?:[^/?#]*@)?([\w.:[\]-]*)/i.exec(bare);
  return `${origin?.[1] ?? ''}${origin?.[2] ?? ''}${end}`;
}

function scrubTelling(found: string, ownOrigin: string): string {
  if (found.includes('://')) return scrubAddress(found, ownOrigin);
  if (found.startsWith('/assets/')) return found;
  if (/^data:/i.test(found)) return 'data:';
  if (/^[?#]/.test(found)) return '';
  if (found.includes('@')) return '<email>';
  return /^[\da-f]{8}-/i.test(found) ? '<id>' : '<n>';
}

/** `text` with every quoted string made `replacement`, its quotes included. */
export function replaceQuoted(text: string, replacement: string): string {
  return text
    .replace(QUOTED_JSON, (_, before: string, after: string) => `${before}${replacement}${after}`)
    .replace(QUOTED, (_, contraction: string | undefined) => contraction ?? replacement);
}

function cutAtSpace(text: string): string {
  if (text.length <= SCRUBBED_MAX) return text;
  const cut = text.slice(0, SCRUBBED_MAX);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('\n'), 0));
}

const scrubText = (text: string, ownOrigin: string): string =>
  replaceQuoted(cutAtSpace(text), '"…"').replace(TELLING, (found) =>
    scrubTelling(found, ownOrigin),
  );

/** An error's message, scrubbed and cut. `ownOrigin` is the page's: `https://para.ph`. */
export function scrubMessage(message: string, ownOrigin: string): string {
  return scrubText(message, ownOrigin).slice(0, MESSAGE_MAX);
}

interface Frame {
  name: string;
  location: string;
}

/** What a frame's location ends in, or is: a line of the message that looks like one is no frame. */
const LOCATION = /:\d+\)?$|^(?:<other>|<anonymous>|native|\[native code\]|index \d+)$/;

/** The frames of a stack, as Chrome (`at name (place)`) or Safari and Firefox (`name@place`) write. */
function framesOf(stack: string): Frame[] {
  return stack.split('\n').flatMap((line) => {
    if (line.length > FRAME_LINE_MAX) return [];
    const match =
      /^\s*at (?:async )?(?:(.*?) \()?(.*?)\)?$/.exec(line) ?? /^([^@]*)@(.*)$/.exec(line);
    const location = match?.[2] ?? '';
    return LOCATION.test(location) ? [{ name: match?.[1] ?? '', location }] : [];
  });
}

/**
 * An error's stack, one frame a line: the function's name, and the place for this site's own files
 * alone. The message a browser writes above the frames is left out, since the report has it.
 */
export function scrubStack(stack: string, ownOrigin: string): string {
  const lines = framesOf(stack)
    .slice(0, STACK_FRAMES_MAX)
    .map(({ name, location }) => {
      const place = ownAsset(location, ownOrigin) ?? ELSEWHERE;
      const safeName = scrubText(name, ownOrigin)
        .replace(/[^\w$.<>[\] ]/g, '')
        .slice(0, FRAME_NAME_MAX)
        .trim();
      return safeName ? `at ${safeName} (${place})` : `at ${place}`;
    });
  while (lines.join('\n').length > STACK_MAX) lines.pop();
  return lines.join('\n');
}

/**
 * Whether an error isn't Para's to hear about: thrown by a browser extension, hidden by the browser
 * because another site's script threw it, or the harmless ResizeObserver one.
 */
export function isForeignError(message: string, stack = ''): boolean {
  if (message.includes('ResizeObserver loop')) return true;
  if (!stack && /^(?:Uncaught )?Script error\.?$/.test(message.trim())) return true;
  const top = framesOf(stack)[0]?.location ?? '';
  return /^(?:chrome|moz|safari-web)-extension:/.test(top);
}
