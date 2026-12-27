import type { DirectionRow } from '@/features/routes/model/routes';

import { skippedWords } from './bound-words';
import { DirectionList } from './direction-list';

interface SkippedDirectionsProps {
  directions: readonly DirectionRow[];
}

/** The directions that skip a box, going the other way (the studio's Figma, G3): how a wrong bound is seen before it is saved. */
export function SkippedDirections({ directions }: SkippedDirectionsProps) {
  if (directions.length === 0) return null;
  return (
    <div
      data-testid="skipped-directions"
      className="flex flex-col gap-1 rounded-lg bg-para-surface-sunken px-3 py-2.5 text-sm/5"
    >
      <p className="font-bold">{skippedWords(directions.length)}</p>
      <DirectionList directions={directions} className="text-para-text-secondary" />
    </div>
  );
}
