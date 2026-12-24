import { cn } from '@/shared/utils/cn';

/** What a drawn point is called: A where the line starts, B where it ends, else its number. */
export type PointLabel = 'A' | 'B' | number;

interface PointMarkProps {
  label: PointLabel;
  isSelected?: boolean;
}

/**
 * A point's mark in the points list (Figma 5448:3118): A green, B orange, the points between them
 * ringed in the line's blue, and filled with it while selected. The letter or number says it too.
 */
export function PointMark({ label, isSelected = false }: PointMarkProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-full font-sn-pro text-xs/4 font-semibold',
        markColour(label, isSelected),
      )}
    >
      {label}
    </span>
  );
}

function markColour(label: PointLabel, isSelected: boolean): string {
  if (label === 'A') return 'bg-direction-start-fill text-text-on-fill';
  if (label === 'B') return 'bg-orange-10 text-text-on-fill';
  if (isSelected) return 'bg-blue-9 text-text-on-fill';
  return 'border-2 border-blue-9 bg-bg-surface text-text-primary';
}
