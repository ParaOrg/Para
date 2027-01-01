import type { ReactNode } from 'react';

/** Its shape (Figma 5371:2712): a dome, a small nub of an arm at each side, four soft waves. */
const SHAPE =
  'M3.75 10.75A10.25 10.25 0 0 1 24.25 10.75V12.8A2.25 2.25 0 0 1 24.25 17.3L24.6 26.4Q21.98 29 19.35 26.4Q16.73 29 14.1 26.4Q11.48 29 8.85 26.4Q6.23 29 3.6 26.4L3.75 17.3A2.25 2.25 0 0 1 3.75 12.8Z';

interface MiddleGhostProps {
  /** Its eyes, the commuter's dot's, which look about as the dot's do (LocatorEyes). */
  eyes?: ReactNode;
}

/**
 * The middle in sight's marker, a ghost 24 px across in the red of a ride's End label (EndSign),
 * its eyes looking about. Always the same shape, upright and still: solid at rest, see-through
 * while the map moves (`data-moving` on a `group` round it, MiddleInSight). Nothing in it takes a tap.
 */
export function MiddleGhost({ eyes }: MiddleGhostProps) {
  return (
    <span
      data-testid="middle-in-sight-ghost"
      className="pointer-events-none absolute inset-0 text-card-red-surface"
    >
      <svg
        viewBox="0 0 28 28"
        aria-hidden
        className="absolute inset-0 size-full transition-opacity duration-base ease-move group-data-moving:opacity-50 motion-reduce:transition-none"
      >
        <path fill="currentColor" d={SHAPE} />
      </svg>
      {/* The eyes are drawn for a ghost 28 across, as the shape is: brought down with it. */}
      <span className="absolute inset-0 origin-top-left scale-[calc(24/28)]">
        <span className="absolute top-0 -left-0.5 size-6">{eyes}</span>
      </span>
    </span>
  );
}
