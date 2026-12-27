import type { Segment } from '@/shared/utils/geo';

import { pointsToClose } from './close-ikot';
import type { AreaTarget } from './drawing-types';

/**
 * What the drawing's toolbar says, pure, so tests/unit/toolbar-text-test.mjs can hold it.
 */

/** A route's length as the toolbar shows it: metres under a kilometre, else km to two places. */
export function formatDistance(metres: number): string {
  return metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(2)} km`;
}

/** Input types that take typed text, dates' too: a key pressed in one is the field's. */
const TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'number',
  'email',
  'password',
  'tel',
  'url',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
]);

/**
 * A key pressed while typing belongs to the field, never to the map: a text input, a text area, a
 * select or anything editable. A focused radio, checkbox or button types nothing, so the map's
 * shortcuts still work there (the map switch keeps the focus on its radio).
 */
export function isTyping(target: EventTarget | null): boolean {
  if (!target) return false;
  const isEditable = 'isContentEditable' in target && target.isContentEditable === true;
  const tagName = 'tagName' in target && typeof target.tagName === 'string' ? target.tagName : '';
  if (tagName === 'INPUT') {
    const type = 'type' in target && typeof target.type === 'string' ? target.type : 'text';
    return TEXT_INPUT_TYPES.has(type.toLowerCase());
  }
  return isEditable || tagName === 'TEXTAREA' || tagName === 'SELECT';
}

/** How many of a route's stretches go straight (Draw's, or refused by the router): the count's "N straight". */
export function straightCount(segments: readonly (Segment | undefined)[]): number {
  return segments.filter((s) => s?.snap === 'freehand').length;
}

/** Whether the keyboard is a Mac's, whose shortcuts read ⌘ for Ctrl. */
export const isMacKeyboard = (): boolean =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

/**
 * A shortcut with the command key, a keycap each, as the computer names it: "Ctrl" "Shift" "Z",
 * or "⌘" "⇧" "Z" on a Mac.
 */
export function commandKeys(keys: readonly string[], isMac: boolean = isMacKeyboard()): string[] {
  if (!isMac) return ['Ctrl', ...keys];
  return ['⌘', ...keys.map((key) => (key === 'Shift' ? '⇧' : key))];
}

/** What the hint reads of a drawing: the tool picked, and whether anything is drawn. */
interface HintedDrawing {
  area: AreaTarget | null;
  controlPoints: readonly unknown[];
  moving: boolean;
  freehand: boolean;
  /** The route it is for, when that exists already: a return trip, or a saved line. */
  target: { routeId: string | null };
  /** The points selected, and whether the editor has said the line is an ikot. */
  selected: readonly number[];
  pickedLoop: boolean | null;
}

/** What the next click on the map does, said under the strip; null where the tool speaks for itself. */
export function toolHint(draw: HintedDrawing, isFinger: boolean): string | null {
  if (draw.moving) return null;
  const click = isFinger ? 'Tap' : 'Click';
  if (draw.area) return cornerHint(draw.controlPoints.length, click);
  if (draw.controlPoints.length === 0) return `${click} where the jeep leaves from.`;
  // Asking to close it, by its first point or by calling it an ikot, before it can go round.
  const isFirstPicked = draw.selected.length === 1 && draw.selected[0] === 0;
  const isClosing = !draw.target.routeId && (draw.pickedLoop === true || isFirstPicked);
  const missing = pointsToClose(draw.controlPoints.length);
  if (isClosing && missing > 0)
    return `Add ${missing} more ${missing === 1 ? 'point' : 'points'} first, then close the ikot.`;
  return `${click} to add a point. It ${draw.freehand ? 'goes straight' : 'follows the streets'}.`;
}

/** A hotspot's box asks for one corner after another, and from three on it can be done. */
function cornerHint(corners: number, click: string): string {
  if (corners === 0) return `${click} where the first corner goes.`;
  return corners < 3 ? `${click} the next corner.` : `${click} the next corner, or press Done.`;
}

/** Why Done cannot be pressed yet; null when it can. */
export function whyNotDone(
  points: number,
  minPoints: number,
  noun: string,
  isWaiting: boolean,
): string | null {
  if (points < minPoints) return `Add at least ${minPoints} ${noun}s`;
  return isWaiting ? 'Waiting for the router' : null;
}

/** What whyCannotSave reads of a drawing: its points, whether it is a hotspot, and the router's debt. */
export interface SaveableDrawing {
  controlPoints: readonly unknown[];
  area: AreaTarget | null;
  snapping: number;
  unresolved: boolean;
}

/**
 * Why the drawing can't be saved yet, or null when it can: the toolbar's Done
 * and, beside the map, the route form's Save ask the same question. A
 * stand-in still on the line is not road geometry yet, and must not be saved.
 */
export function whyCannotSave(draw: SaveableDrawing): string | null {
  const isArea = draw.area !== null;
  return whyNotDone(
    draw.controlPoints.length,
    isArea ? 3 : 2,
    isArea ? 'corner' : 'point',
    draw.snapping > 0 || draw.unresolved,
  );
}
