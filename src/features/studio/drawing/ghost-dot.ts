import type { MapLibreMap } from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import type { LngLat, Segment } from '@/shared/utils/geo';

import { splitCurve } from './curves';
import { CLOSING, EMPTY } from './draw-layers';
import { POINT_LAYER } from './draw-point-layers';
import { rgbOf, type RgbaImage } from './handle-diamond';

/**
 * The hint that a click on the line adds a point there: a small hollow dot with a plus, under
 * the mouse along the line (use-ghost-dot.ts). Pure, so tests/unit/ghost-dot-test.mjs holds when
 * it shows, where, and the picture the map draws.
 */

/** What lies under the mouse, and what the drawing is doing, as the ghost reads them. */
export interface Hover {
  /** The stretch under the mouse, by index (CLOSING for a hotspot's last edge), or null. */
  gap: number | null;
  /** Whether a point or a curve's handle is under it: a click there selects or drags. */
  isOnPoint: boolean;
  /** Whether it is by where the line may close: a click there closes it (use-connect-hint.ts). */
  isNearClose: boolean;
  /** Whether a button is held: a drag, of a point, a handle, a bend or the map. */
  isPressed: boolean;
  /** Whether Shift (straighten) or Ctrl/⌘ (select) is held: a click then inserts nothing. */
  isModified: boolean;
  /** Move: a click on the line inserts nothing. */
  isMoving: boolean;
  /** Choosing where a new route leaves a saved line: a click only picks. */
  isPicking: boolean;
  /** Whether a point is selected: a click on the line then only lets it go. */
  hasSelection: boolean;
}

/** Whether a click where the mouse is would insert a point on the line (draw-clicks.ts). */
export function isGhostShown(hover: Hover): boolean {
  return (
    hover.gap !== null &&
    !hover.isOnPoint &&
    !hover.isNearClose &&
    !hover.isPressed &&
    !hover.isModified &&
    !hover.isMoving &&
    !hover.isPicking &&
    !hover.hasSelection
  );
}

/**
 * Where a click on stretch `gap` would put its point, `placed` being where the click lands
 * (tap-point.ts insertedAt): there, or on a Draw curve its vertex nearest, as insertInGap
 * (drawing-edits.ts) splits it; a hotspot's closing edge appends the click itself.
 */
export function ghostSpot(segments: readonly Segment[], gap: number, placed: LngLat): LngLat {
  const segment = gap === CLOSING ? undefined : segments[gap];
  const halves = segment ? splitCurve(segment, placed) : null;
  return halves ? halves[1].coordinates[0] : placed;
}

export const GHOST_LAYER = 'draw-ghost-dot';

/** The images the ghost's layer draws: over a route's line, and over a hotspot's outline. */
const GHOST_IMAGE = 'draw-ghost-dot';
const OUTLINE_GHOST_IMAGE = 'draw-ghost-dot-outline';
export const ghostIcon = (isOutline: boolean): string =>
  isOutline ? OUTLINE_GHOST_IMAGE : GHOST_IMAGE;

/** Across, in CSS pixels: a little smaller than a point's dot with its ring. */
const GHOST_PX = 14;
/** Its ring's width, and its plus's stroke, in CSS pixels: two each, the point's own ring's. */
const STROKE_PX = 2;
/** How far each arm of the plus reaches from the middle, in CSS pixels. */
const ARM_PX = 3;
/** Samples per pixel along each side, for soft edges. */
const SAMPLES = 4;

/**
 * A hollow dot in `fill`, its ring and the plus inside it in `ink`, `GHOST_PX` across, drawn at
 * `pixelRatio` so it stays sharp on a dense screen.
 */
export function ghostImage(ink: string, fill: string, pixelRatio: number): RgbaImage {
  const size = Math.round(GHOST_PX * pixelRatio);
  const half = size / 2;
  const inner = half - STROKE_PX * pixelRatio;
  const arm = ARM_PX * pixelRatio;
  const stroke = (STROKE_PX * pixelRatio) / 2;
  const [ir, ig, ib] = rgbOf(ink);
  const [fr, fg, fb] = rgbOf(fill);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let inInk = 0;
      let inFill = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const dx = Math.abs(x + (sx + 0.5) / SAMPLES - half);
          const dy = Math.abs(y + (sy + 0.5) / SAMPLES - half);
          const reach = Math.hypot(dx, dy);
          const isPlus = (dx <= stroke && dy <= arm) || (dy <= stroke && dx <= arm);
          if (reach > half) continue;
          if (reach > inner || isPlus) inInk++;
          else inFill++;
        }
      }
      const covered = inInk + inFill;
      if (covered === 0) continue;
      const i = (y * size + x) * 4;
      const inkShare = inInk / covered;
      data[i] = Math.round(ir * inkShare + fr * (1 - inkShare));
      data[i + 1] = Math.round(ig * inkShare + fg * (1 - inkShare));
      data[i + 2] = Math.round(ib * inkShare + fb * (1 - inkShare));
      data[i + 3] = Math.round((255 * covered) / (SAMPLES * SAMPLES));
    }
  }
  return { width: size, height: size, data };
}

/** The ghost's source, which the suites read. */
export const GHOST_SRC = 'draw-ghost';

/** Its source, picture and layer, once: over the line, under the points, never over one. */
export function addGhostLayer(map: MapLibreMap, isOutline: boolean): void {
  if (map.getSource(GHOST_SRC)) return;
  map.addSource(GHOST_SRC, { type: 'geojson', data: EMPTY });
  const pixelRatio = Math.max(1, Math.round(window.devicePixelRatio || 1));
  const pictures = [
    [GHOST_IMAGE, STUDIO_PAINT['Paint/draw-line']],
    [OUTLINE_GHOST_IMAGE, STUDIO_PAINT['Paint/draw-outline']],
  ] as const;
  for (const [name, ink] of pictures) {
    const picture = ghostImage(ink, MAP_PAINT['Paint/casing'], pixelRatio);
    if (!map.hasImage(name)) map.addImage(name, picture, { pixelRatio });
  }
  map.addLayer(
    {
      id: GHOST_LAYER,
      type: 'symbol',
      source: GHOST_SRC,
      layout: {
        'icon-image': ghostIcon(isOutline),
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    },
    POINT_LAYER,
  );
}
