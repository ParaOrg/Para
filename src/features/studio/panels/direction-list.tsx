import type { DirectionRow } from '@/features/routes/model/routes';
import { cn } from '@/shared/utils/cn';

import { directionWords } from './bound-words';

interface DirectionListProps {
  directions: readonly DirectionRow[];
  className?: string;
}

/** Directions by mode and ends, one a line. A long list scrolls, as a terminal's checklist does. */
export function DirectionList({ directions, className }: DirectionListProps) {
  return (
    <ul className={cn('max-h-56 space-y-1 overflow-y-auto pr-1', className)}>
      {directions.map((v) => (
        <li key={v.id}>{directionWords(v)}</li>
      ))}
    </ul>
  );
}
