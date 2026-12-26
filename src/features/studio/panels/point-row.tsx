import { cn } from '@/shared/utils/cn';

import { pointDistanceClasses, pointRowClasses } from './point-row-look';
import { useIsLit } from './use-is-lit';
import type { LitPoint } from '../drawing/lit-point';
import { PointMark, type PointLabel } from '../drawing/point-mark';

interface PointRowProps {
  /** The point's index in the drawing. */
  index: number;
  label: PointLabel;
  /** Its street, or what stands in for one. */
  name: string;
  distance: string;
  isSelected: boolean;
  lit: LitPoint;
  /** Selects its point; `isAdding` adds it to the points selected already. */
  onPick: (index: number, isAdding: boolean) => void;
}

/** A point of the line on the points list: pointed at, it lights its point; picked, selects it. */
export function PointRow({ index, label, name, distance, isSelected, lit, onPick }: PointRowProps) {
  const isLit = useIsLit(lit, index);
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      aria-label={`Point ${label}: ${name}, ${distance}`}
      onClick={(event) => onPick(index, event.shiftKey || event.ctrlKey || event.metaKey)}
      onPointerEnter={() => lit.set(index)}
      onPointerLeave={() => lit.set(null)}
      onFocus={() => lit.set(index)}
      onBlur={() => lit.set(null)}
      className={pointRowClasses({ isSelected, isLit })}
    >
      <PointMark label={label} isSelected={isSelected} />
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-sm/5 font-medium',
          isSelected ? 'text-para-text-action' : 'text-text-primary',
        )}
      >
        {name}
      </span>
      <span className={pointDistanceClasses(isSelected)}>{distance}</span>
    </button>
  );
}
