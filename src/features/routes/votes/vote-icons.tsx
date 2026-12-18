// Stand-in icons for the vote row and the confidence level, until the owner draws them: plain
// strokes in currentColor, 20 across, each beside words that say the same.

import type { ConfidenceLevel } from '../model/confidence-level';

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** A tick: the answer taken. */
export function TickIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden {...STROKE}>
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}

/** Each level's mark: a tick, a question mark, a cross, each in a ring. */
const LEVEL_PATH: Record<ConfidenceLevel, string> = {
  high: 'M6.5 10.25l2.5 2.5 4.5-5',
  mixed: 'M8 8a2 2 0 1 1 2.75 1.85c-.45.2-.75.6-.75 1.1v.55M10 14h.01',
  low: 'M7.5 7.5l5 5M12.5 7.5l-5 5',
};

export function LevelIcon({ level }: { level: ConfidenceLevel }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden {...STROKE}>
      <circle cx="10" cy="10" r="7.25" />
      <path d={LEVEL_PATH[level]} />
    </svg>
  );
}
