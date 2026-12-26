import type { ExpressionSpecification } from 'maplibre-gl';

/*
 * A curve's handles as a pen tool draws them: a diamond at each arm's end, white at rest and
 * filled under the press that holds it. The diamonds are images the map draws (diamondImage, pure,
 * so tests/unit/handle-diamond-test.mjs can hold it). Which handle is held is in the handle
 * source's data (held-handle.ts), and the layers pick it by fixed filters: a filter never changes,
 * as changing one makes the map lay the source's tiles out again from the data they already hold,
 * which can race a setData and leave a diamond drawn where it no longer is.
 */
/** The image the held handle's layer draws. */
export const DIAMOND_IMAGE = 'draw-handle-diamond';
/** The image of a handle at rest. */
export const REST_DIAMOND_IMAGE = 'draw-handle-diamond-rest';

/** The held handle's layer: its diamond filled. */
export const HANDLE_HELD_LAYER = 'draw-handle-held';
/** The other handles' layer: their diamonds white. */
export const HANDLE_REST_LAYER = 'draw-handle-rest';

/** Corner to corner, in CSS pixels. */
const DIAMOND_PX = 12;

/** The rim round it, in CSS pixels. */
const RIM_PX = 1;

/** Samples per pixel along each side, for soft edges. */
const SAMPLES = 4;

/** An image as MapLibre's addImage takes one: RGBA bytes, row by row. */
export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** `#rrggbb` as red, green and blue, 0–255. */
export function rgbOf(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * A diamond in `fill` with a `rim` round it, `rimPx` thick, `DIAMOND_PX` across, drawn at
 * `pixelRatio` so it stays sharp on a dense screen.
 */
export function diamondImage(
  fill: string,
  rim: string,
  pixelRatio: number,
  rimPx = RIM_PX,
): RgbaImage {
  const size = Math.round(DIAMOND_PX * pixelRatio);
  const half = size / 2;
  const inner = half - rimPx * pixelRatio;
  const [fr, fg, fb] = rgbOf(fill);
  const [rr, rg, rb] = rgbOf(rim);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let inFill = 0;
      let inRim = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const dx = Math.abs(x + (sx + 0.5) / SAMPLES - half);
          const dy = Math.abs(y + (sy + 0.5) / SAMPLES - half);
          const reach = dx + dy;
          if (reach <= inner) inFill++;
          else if (reach <= half) inRim++;
        }
      }
      const covered = inFill + inRim;
      if (covered === 0) continue;
      const i = (y * size + x) * 4;
      const fillShare = inFill / covered;
      data[i] = Math.round(fr * fillShare + rr * (1 - fillShare));
      data[i + 1] = Math.round(fg * fillShare + rg * (1 - fillShare));
      data[i + 2] = Math.round(fb * fillShare + rb * (1 - fillShare));
      data[i + 3] = Math.round((255 * covered) / (SAMPLES * SAMPLES));
    }
  }
  return { width: size, height: size, data };
}

const IS_POINT: ExpressionSpecification = ['==', ['geometry-type'], 'Point'];

/** The layers' filters: the dots, every handle's but the held one's; the diamond, the held one's. */
export const HANDLE_FILTERS: Record<'dot' | 'held', ExpressionSpecification> = {
  dot: ['all', IS_POINT, ['!=', ['get', 'held'], true]],
  held: ['all', IS_POINT, ['==', ['get', 'held'], true]],
};
