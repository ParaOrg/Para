import type { ReactNode } from 'react';

interface MiddleGhostProps {
  /** Its eyes, 24 px across: the commuter's dot's, which look about as his do (LocatorEyes). */
  eyes?: ReactNode;
}

/**
 * The middle in sight's dot while the map moves: a classic ghost, 28 px, its round top and wavy
 * hem see-through in the dot's purple, its eyes looking about. A placeholder look until the owner
 * designs one. Nothing in it takes a tap.
 */
export function MiddleGhost({ eyes }: MiddleGhostProps) {
  return (
    <span
      data-testid="middle-in-sight-ghost"
      className="pointer-events-none absolute inset-0 text-brand-border"
    >
      <svg viewBox="0 0 28 28" aria-hidden className="absolute inset-0 size-full opacity-50">
        <path
          fill="currentColor"
          d="M2 13a12 12 0 0 1 24 0v12q-1.5 3-3 0t-3 0-3 0-3 0-3 0-3 0-3 0-3 0z"
        />
      </svg>
      <span className="absolute top-0.5 left-0.5 size-6">{eyes}</span>
    </span>
  );
}
