import type { MapLibreMap } from 'maplibre-gl';

import { lineLength, type LngLat, type Segment } from '@/shared/utils/geo';

import { distanceAlong, stretchMetres } from './point-places';

/** Clear of the cursor, up and to its right; and to its left once the map ends there. */
const GAP_PX = 14;
const EDGE_ROOM_PX = 84;

const DOT =
  'pointer-events-none absolute top-0 left-0 size-3.5 rounded-full border-2 border-para-border-focus bg-para-surface-default';
const LABEL =
  'pointer-events-none absolute top-0 left-0 rounded-md bg-para-surface-inverse px-2 py-1 font-sn-pro text-xs/4 font-bold whitespace-nowrap text-para-text-inverse';

/** How long the line is with the stretch a click would add, beside the cursor. */
export interface CursorLength {
  /** At `point`, for the line drawn with `offered` after it. */
  show: (point: { x: number; y: number }, offered: readonly LngLat[]) => void;
  clear: () => void;
  remove: () => void;
}

/**
 * The length beside the cursor while a point is about to be added (the studio's Figma, D2). It is
 * moved by hand, outside React and outside the map's own sources, so that a move of the mouse
 * redraws neither the panel nor a layer. Its words are hidden from a screen reader, which has the
 * line's length from the drawing's count.
 */
export function cursorLength(
  map: MapLibreMap,
  segments: readonly (Segment | undefined)[],
): CursorLength {
  const drawnM = stretchMetres(segments).reduce((sum, metres) => sum + metres, 0);
  // Made as it first shows: most of a drawing's changes are never followed by a cursor over the map.
  let marks: CursorMarks | null = null;

  return {
    show: ({ x, y }, offered) => {
      marks ??= cursorMarks(map);
      const { root, dot, label } = marks;
      root.hidden = false;
      label.textContent = distanceAlong(drawnM + lineLength([...offered]));
      dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      const isAtEdge = x > map.getContainer().clientWidth - EDGE_ROOM_PX;
      label.style.transform = isAtEdge
        ? `translate(${x - GAP_PX}px, ${y - GAP_PX}px) translate(-100%, -100%)`
        : `translate(${x + GAP_PX}px, ${y - GAP_PX}px) translate(0, -100%)`;
    },
    clear: () => {
      if (marks) marks.root.hidden = true;
    },
    remove: () => marks?.root.remove(),
  };
}

interface CursorMarks {
  root: HTMLElement;
  dot: HTMLElement;
  label: HTMLElement;
}

function cursorMarks(map: MapLibreMap): CursorMarks {
  const dot = document.createElement('span');
  dot.className = DOT;
  const label = document.createElement('span');
  label.className = LABEL;
  label.dataset.testid = 'cursor-length';
  const root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.append(dot, label);
  map.getContainer().append(root);
  return { root, dot, label };
}
