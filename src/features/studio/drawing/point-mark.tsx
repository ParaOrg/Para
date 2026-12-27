import { cn } from '@/shared/utils/cn';

/** What a drawn point is called: A where the line starts, B where it ends, else its number. */
export type PointLabel = 'A' | 'B' | number;

/** A mark's colours, in the list and on the map: A green, B orange, the points between them white. */
export function pointMarkColour(label: PointLabel): string {
  if (label === 'A') return 'bg-direction-start-fill text-para-text-inverse';
  if (label === 'B') return 'bg-orange-10 text-para-text-inverse';
  return 'border-2 border-para-surface-inverse bg-para-surface-default text-para-text-primary';
}

interface PointMarkProps {
  label: PointLabel;
  /** Its row's, or as large as it stands on the map. */
  size?: keyof typeof SIZE;
}

const SIZE = { list: 'size-6 text-xs/4', map: 'size-7 text-sm/none' } as const;

/**
 * A point's mark in the points list (the studio's Figma, D2): A green, B orange, the points between
 * them white in a dark ring. The letter or number says it too.
 */
export function PointMark({ label, size = 'list' }: PointMarkProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-sn-pro font-bold',
        SIZE[size],
        pointMarkColour(label),
      )}
    >
      {label}
    </span>
  );
}
