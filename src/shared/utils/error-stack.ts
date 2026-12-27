import { ownAsset, scrubNumbers } from './error-scrub';

/**
 * An error's stack, for an error report: the functions' names, and the place in this site's own
 * scripts. A line that isn't surely a frame is part of the message, which the report has already, so
 * it is left out. The page runs this before a report is queued, and the Worker again.
 */

/** The most characters of a stack that a report holds. */
export const STACK_MAX = 2000;
const FRAMES_MAX = 12;
const LINE_MAX = 500;
const NAME_MAX = 60;

/** Where a frame's path was. */
const ELSEWHERE = '<other>';

/** Where a frame may be: an address with its line, or one of the browsers' own words for nowhere. */
const PLACE =
  /^(?:(?:[a-z][a-z\d+.-]*:\/\/|\/assets\/|eval at ).*:\d+|<other>|<anonymous>(?::\d+){0,2}|native|\[native code\]|index \d+)$/i;

/** A function's name as code writes it, so words of a message never pass for one. */
const NAME =
  /^(?:(?:new |get |set )?[\w$.<>#/*]+(?: \[as [\w$.<>#]+\])?|(?:global|module|eval) code)$/;

interface Frame {
  name: string;
  place: string;
}

/** The frames of a stack, as Chrome (`at name (place)`) or Safari and Firefox (`name@place`) write. */
function framesOf(stack: string): Frame[] {
  return stack.split('\n').flatMap((line) => {
    if (line.length > LINE_MAX) return [];
    const match =
      /^\s*at (?:async )?(?:(.*?) \((.*)\)|(.*))$/.exec(line) ?? /^([^@]*)@(.*)$/.exec(line);
    const place = match?.[2] ?? match?.[3] ?? '';
    return PLACE.test(place) ? [{ name: match?.[1] ?? '', place }] : [];
  });
}

/** `stack` with one frame a line, scrubbed and cut. `ownOrigin` is the page's: `https://para.ph`. */
export function scrubStack(stack: string, ownOrigin: string): string {
  const lines = framesOf(stack)
    .slice(0, FRAMES_MAX)
    .map(({ name, place }) => {
      const shown = ownAsset(place, ownOrigin) ?? ELSEWHERE;
      const safeName = NAME.test(name) ? scrubNumbers(name).slice(0, NAME_MAX) : '';
      return safeName ? `at ${safeName} (${shown})` : `at ${shown}`;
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
  return /^(?:chrome|moz|safari-web)-extension:/.test(framesOf(stack)[0]?.place ?? '');
}
