/** A circle on the ground as the screen shows it: its half-widths in pixels and their turn. */
export interface GroundEllipse {
  rx: number;
  ry: number;
  turnDeg: number;
}

type ScreenStep = readonly [number, number];

/**
 * The ellipse a ground circle makes on the screen, from where its radius points east and north
 * land (each a step in pixels from the centre). A tilted, turned map draws the circle squashed,
 * and close to its centre the squash is even, so the ring is the unit circle stretched by those
 * two steps: its half-widths are that stretch's singular values, its turn the larger one's way.
 */
export function groundEllipse(east: ScreenStep, north: ScreenStep): GroundEllipse {
  const [a, c] = east;
  const [b, d] = north;
  // The stretch times itself turned over: its eigenvalues are the half-widths squared.
  const p = a * a + b * b;
  const q = c * c + d * d;
  const r = a * c + b * d;
  const mean = (p + q) / 2;
  const spread = Math.hypot((p - q) / 2, r);
  return {
    rx: Math.sqrt(mean + spread),
    ry: Math.sqrt(Math.max(0, mean - spread)),
    turnDeg: (Math.atan2(2 * r, p - q) * 90) / Math.PI,
  };
}
