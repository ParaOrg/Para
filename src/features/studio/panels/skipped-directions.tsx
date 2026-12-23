import type { DirectionRow } from '@/features/routes/model/routes';

import { directionWords, skippedWords } from './bound-words';

interface SkippedDirectionsProps {
  directions: readonly DirectionRow[];
}

/** The directions that skip a box, going the other way (Figma 5422:3403): how a wrong bound is seen before it is saved. */
export function SkippedDirections({ directions }: SkippedDirectionsProps) {
  if (directions.length === 0) return null;
  return (
    <div
      data-testid="skipped-directions"
      className="flex flex-col gap-2 rounded-xl bg-bg-surface-secondary p-3 text-sm/5"
    >
      <p className="font-semibold text-text-primary">{skippedWords(directions.length)}</p>
      <ul className="flex flex-col gap-2 text-text-secondary">
        {directions.map((v) => (
          <li key={v.id}>{directionWords(v)}</li>
        ))}
      </ul>
    </div>
  );
}
