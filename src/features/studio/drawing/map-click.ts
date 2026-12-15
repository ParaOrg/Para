/**
 * What a click on the map means while drawing, from what lies under it and how it came. Pure, so
 * its order is tested; draw-clicks.ts reads the map and does what it answers. The line's own click
 * (insert a point, or shift: straighten the stretch) stays onLineClick's, and a press-and-drag is
 * draw-mouse.ts', draw-pen.ts', draw-handle-drag.ts' and draw-select-box.ts'.
 */

/** A click on the map, as onMapClick reads it. */
export interface MapClick {
  /** The drawing's point under the click, by index, or null. */
  point: number | null;
  /** Whether the line or a curve's handle is under the click: their own handlers answer it. */
  isOnLineOrHandle: boolean;
  /** Whether the click is by where the line may close (use-connect-hint.ts). */
  isNearClose: boolean;
  /** Whether it came from a finger, whose tap on a point draw-touch.ts has already answered. */
  isFinger: boolean;
  /** As Ctrl/⌘ (Figma): a click on a point adds it or takes it out; a miss keeps a selection. */
  isShift: boolean;
  /** Ctrl, or ⌘ on a Mac (selection.ts): a click adds a point to the selection or takes it out. */
  isToggle: boolean;
  /** Move: a click selects or deselects, and never adds a point. */
  isMoving: boolean;
  /** Choosing where a new route leaves a saved line: a click only picks. */
  isPicking: boolean;
  /** Whether a point is selected, its bar open. */
  hasSelection: boolean;
  /** Whether the press this click ends dragged the point under it. */
  hasDragged: boolean;
}

/**
 * Select a point alone, or add it to the selection or take it out (`toggle`); or pick, close the
 * line, add a point or do nothing, `deselects` saying whether the selection, if any, is let go
 * first.
 */
export type MapClickAction =
  | { kind: 'select'; point: number }
  | { kind: 'toggle'; point: number }
  | { kind: 'pick' | 'close' | 'add' | 'none'; deselects: boolean };

/**
 * In this order: a finger's tap with the point bar open only closes it. While picking, a click
 * picks. A mouse's Shift+click or Ctrl/⌘+click on a point adds it to the selection or takes it out,
 * as in Figma, even by the closing point; a press that dragged the point was the drag. A
 * Ctrl/⌘+click anywhere else does nothing: it is a selection's gesture, never an edit; so does a
 * Shift+click with points selected, which keeps them, as in Figma: a near miss lets none go.
 * Without, a Shift+click elsewhere is the line's (onLineClick straightens the stretch) or adds a
 * point. A mouse's plain click by the closing point closes the line on it, even on the first point
 * or with the bar open; not in Move, which adds nothing, and not a finger's, which sees no badge
 * and closes with the toolbar's button. A press that dragged a point was the drag, and leaves the
 * bar as it was. A mouse's plain click on a point selects it alone, for the point bar. Any other
 * click with the bar open only closes it, so that putting the bar away never adds a point: the next
 * click adds. Then a click on empty map adds a point, except in Move.
 */
export function mapClickAction(click: MapClick): MapClickAction {
  const { hasSelection } = click;
  if (hasSelection && (click.isFinger || click.isPicking)) return { kind: 'none', deselects: true };
  if (click.isPicking) return { kind: 'pick', deselects: false };
  const isMouse = !click.isFinger;
  if (isMouse && click.point !== null && (click.isToggle || click.isShift)) {
    return click.hasDragged
      ? { kind: 'none', deselects: false }
      : { kind: 'toggle', point: click.point };
  }
  if (isMouse && (click.isToggle || (click.isShift && hasSelection))) {
    return { kind: 'none', deselects: false };
  }
  const isPlainMouse = isMouse && !click.isShift;
  if (isPlainMouse && !click.isMoving && click.isNearClose) {
    return { kind: 'close', deselects: hasSelection };
  }
  if (click.point !== null && click.hasDragged) return { kind: 'none', deselects: false };
  if (isPlainMouse && click.point !== null) return { kind: 'select', point: click.point };
  if (hasSelection) return { kind: 'none', deselects: true };
  if (click.isMoving || click.point !== null || click.isOnLineOrHandle) {
    return { kind: 'none', deselects: false };
  }
  return { kind: 'add', deselects: false };
}
