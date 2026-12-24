import './draw-toolbar-icons.css';

/**
 * The drawing screen's icons, from the owner's toolbar frame (4614:15351) and drawing screen:
 * Figma's own files, painted in currentColor through a mask
 * (draw-toolbar-icons.css), 20 across as the frame draws them. Draw's file
 * is drawn on a 24 grid where the others are on 20; the frame scales its
 * instance into the same 20 slot, so it is rendered at 20 too, a touch
 * smaller, exactly as Figma shows it.
 */

/** Undo's arrow, turning back to the left. */
export function UndoIcon() {
  return <span aria-hidden className="draw-icon draw-icon-undo size-5" />;
}

/** Redo's arrow: Undo's, mirrored. */
export function RedoIcon() {
  return <span aria-hidden className="draw-icon draw-icon-redo size-5" />;
}

/** Move's arrow, the cursor that selects and drags. */
export function MoveIcon() {
  return <span aria-hidden className="draw-icon draw-icon-move size-5" />;
}

/** Snap's crosshair: the point lands on the street. */
export function SnapIcon() {
  return <span aria-hidden className="draw-icon draw-icon-snap size-5" />;
}

/** Draw's pencil: the stretch goes where the hand puts it. */
export function DrawIcon() {
  return <span aria-hidden className="draw-icon draw-icon-draw size-5" />;
}

/** Reverse's two arrows: where the line starts and ends change over. */
export function ReverseIcon() {
  return <span aria-hidden className="draw-icon draw-icon-reverse size-5" />;
}

/** Delete's bin. */
export function DeleteIcon() {
  return <span aria-hidden className="draw-icon draw-icon-delete size-5" />;
}

/** A route's line between its two ends: the start from an OSM route. */
export function OsmRouteIcon() {
  return <span aria-hidden className="draw-icon draw-icon-osm-route size-5.5" />;
}
