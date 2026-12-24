import type { DrawRefs } from './draw-context';
import { isMacKeyboard } from './toolbar-text';

/**
 * Several points selected at once, pure, as in Figma: Shift+click or Ctrl/⌘+click adds a point to
 * the selection or takes it out (map-click.ts), and Shift+drag or Ctrl/⌘+drag draws a box whose
 * points join it (draw-select-box.ts). A selection is the points' indices, ascending, each once.
 */

/** A pixel on the map. */
interface Pixel {
  x: number;
  y: number;
}

/** The keys a mouse's press or click reports. */
interface Keys {
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}

/**
 * Whether a mouse's press comes with Ctrl or ⌘: a selection's click or box (isToggleKey), or on a
 * Mac a Ctrl+click, the system's right-click, which deletes a point. Never a drag, a pen's point
 * or a bend: those presses let it go by.
 */
export const isKeyedPress = (e: { ctrlKey: boolean; metaKey: boolean }): boolean =>
  e.ctrlKey || e.metaKey;

/**
 * Whether a mouse's press comes with Shift, Ctrl or ⌘: never a pen's point or a bend, which let it
 * go by for a selection's box (isBoxPress) or a Mac's right-click.
 */
export const isModifiedPress = (e: Keys): boolean => e.shiftKey || isKeyedPress(e);

/**
 * Whether the key that adds to the selection anywhere is held: Ctrl, or ⌘ on a Mac, where
 * Ctrl+click is the system's right-click (a point's delete) and stays so. Shift adds too, but
 * only on a point: elsewhere its click straightens or adds (map-click.ts).
 */
export const isToggleKey = (
  e: { ctrlKey: boolean; metaKey: boolean },
  isMac: boolean = isMacKeyboard(),
): boolean => (isMac ? e.metaKey : e.ctrlKey);

/**
 * Whether a mouse's press may draw a selection's box (draw-select-box.ts): with the key that adds
 * to the selection, or with Shift alone, as in Figma. Not a Mac's Ctrl+Shift, its right-click.
 */
export const isBoxPress = (e: Keys, isMac: boolean = isMacKeyboard()): boolean =>
  isToggleKey(e, isMac) || (e.shiftKey && !isKeyedPress(e));

/** The selection with point `i` added, or taken out when it was in. */
export function toggled(selection: readonly number[], i: number): number[] {
  return selection.includes(i)
    ? selection.filter((j) => j !== i)
    : [...selection, i].sort((a, b) => a - b);
}

/** The selection with the points `more` added: a box's. */
export function withAdded(selection: readonly number[], more: readonly number[]): number[] {
  return [...new Set([...selection, ...more])].sort((a, b) => a - b);
}

/**
 * The indices of the `pixels` (the drawing's points, projected) inside the box whose opposite
 * corners are `a` and `b`, either way round, its edges included.
 */
export function pointsInBox(pixels: readonly Pixel[], a: Pixel, b: Pixel): number[] {
  const [left, right] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const [top, bottom] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  return pixels.flatMap((p, i) =>
    p.x >= left && p.x <= right && p.y >= top && p.y <= bottom ? [i] : [],
  );
}

/** Whether a point or an entry point is selected: the next click on the map then only lets it go. */
export const hasSelection = (refs: Pick<DrawRefs, 'selected' | 'entryPoint'>): boolean =>
  refs.selected.current.length > 0 || refs.entryPoint.current !== null;
