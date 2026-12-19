import type { ReactNode } from 'react';

import './middle-ghost.css';

/** At rest, upright (Figma 5365:2707): a dome, its sides flaring a little to three soft waves. */
const UPRIGHT =
  'M3 12.5A11 11 0 0 1 25 12.5L25.8 23.4Q26.4 25.6 24.6 25.4Q21.3 28.4 17.7 25.6Q14 28.4 10.3 25.6Q6.7 28.4 3.4 25.4Q1.6 25.6 2.2 23.4Z';
/** On the move, blown (Figma 5365:2713): its head up at the top left, its body swept right. */
const BLOWN =
  'M1.2 12C0.4 6 3 0.9 7 0.9C10.6 0.9 13 3.6 13.4 7.5C14 12 16.5 16.5 21 18.6Q24 19.8 25.4 19.6Q24.6 21.2 22.4 21.4Q21.6 24.6 18.4 23.6Q16.8 26.6 13.6 25.2Q11.6 28 8.6 26.4Q6.4 28.2 4.8 26.6C2.4 22.6 1.6 17 1.2 12Z';

interface MiddleGhostProps {
  /** Its eyes, 24 px across: the commuter's dot's, which look about as his do (LocatorEyes). */
  eyes?: ReactNode;
}

/**
 * The middle in sight's marker, a ghost 28 px across in the brand's purple, its eyes looking
 * about. At rest it stands upright and solid; while the map moves (`data-moving` on a `group`
 * round it, MiddleInSight) it is see-through and blown to the side, swaying in the wind
 * (middle-ghost.css), its eyes over its head. Nothing in it takes a tap.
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
        <path className="group-data-moving:hidden" fill="currentColor" d={UPRIGHT} />
        <path
          className="middle-ghost-blown hidden group-data-moving:inline"
          fill="currentColor"
          d={BLOWN}
        />
      </svg>
      <span className="absolute top-0 -left-0.5 size-6 group-data-moving:top-0.25 group-data-moving:-left-1.75">
        {eyes}
      </span>
    </span>
  );
}
