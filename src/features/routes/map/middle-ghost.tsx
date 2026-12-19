import type { ReactNode } from 'react';

/** Its shape (Figma 5365:2707): a dome, its sides flaring a little to three soft waves. */
const SHAPE =
  'M3 12.5A11 11 0 0 1 25 12.5L25.8 23.4Q26.4 25.6 24.6 25.4Q21.3 28.4 17.7 25.6Q14 28.4 10.3 25.6Q6.7 28.4 3.4 25.4Q1.6 25.6 2.2 23.4Z';

interface MiddleGhostProps {
  /** Its eyes, 24 px across: the commuter's dot's, which look about as his do (LocatorEyes). */
  eyes?: ReactNode;
}

/**
 * The middle in sight's marker, a ghost 28 px across in the brand's purple, its eyes looking
 * about. Always the same shape, upright and still: solid at rest, see-through while the map moves
 * (`data-moving` on a `group` round it, MiddleInSight). Nothing in it takes a tap.
 */
export function MiddleGhost({ eyes }: MiddleGhostProps) {
  return (
    <span
      data-testid="middle-in-sight-ghost"
      className="pointer-events-none absolute inset-0 text-brand-border"
    >
      <svg
        viewBox="0 0 28 28"
        aria-hidden
        className="absolute inset-0 size-full transition-opacity duration-base ease-move group-data-moving:opacity-50 motion-reduce:transition-none"
      >
        <path fill="currentColor" d={SHAPE} />
      </svg>
      <span className="absolute top-0 -left-0.5 size-6">{eyes}</span>
    </span>
  );
}
