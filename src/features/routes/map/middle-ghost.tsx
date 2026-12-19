import { useId, type ReactNode } from 'react';

import './middle-ghost.css';

/** Its scalloped hem, 36 wide from x -4, so a slide of one 3-wide scallop leaves no gap. */
const HEM = `M-4 24h36v1q-1.5 3-3 0${'t-3 0'.repeat(11)}z`;

interface MiddleGhostProps {
  /** Its eyes, 24 px across: the commuter's dot's, which look about as his do (LocatorEyes). */
  eyes?: ReactNode;
}

/**
 * The middle in sight's marker: a classic ghost, 28 px, its round top and wavy hem in the brand's
 * purple, its eyes looking about. Solid at rest; while the map moves (`data-moving` on a `group`
 * round it, MiddleInSight) see-through, its hem walking (middle-ghost.css). A placeholder look
 * until the owner designs one. Nothing in it takes a tap.
 */
export function MiddleGhost({ eyes }: MiddleGhostProps) {
  const clip = useId();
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
        <clipPath id={clip}>
          <rect x="2" width="24" height="28" />
        </clipPath>
        <path fill="currentColor" d="M2 13a12 12 0 0 1 24 0v12H2z" />
        <g clipPath={`url(#${clip})`}>
          <path className="middle-ghost-hem" fill="currentColor" d={HEM} />
        </g>
      </svg>
      <span className="absolute top-0.5 left-0.5 size-6">{eyes}</span>
    </span>
  );
}
