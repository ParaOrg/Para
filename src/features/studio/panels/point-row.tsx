import { pointDistanceClasses, pointRowClasses, ROW_BUTTON, ROW_NAME } from './point-row-look';
import { RemovePointButton } from './remove-point-button';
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
  onRemove: (index: number) => void;
}

/**
 * A point of the line on the points list: pointed at, it lights its point and offers to remove it;
 * picked, it selects it.
 */
export function PointRow({
  index,
  label,
  name,
  distance,
  isSelected,
  lit,
  onPick,
  onRemove,
}: PointRowProps) {
  const isLit = useIsLit(lit, index);
  return (
    <div
      onPointerEnter={() => lit.set(index)}
      onPointerLeave={() => lit.set(null)}
      onFocus={() => lit.set(index)}
      onBlur={() => lit.set(null)}
      className={pointRowClasses({ isSelected, isLit })}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={`Point ${label}: ${name}, ${distance}`}
        onClick={(event) => onPick(index, event.shiftKey || event.ctrlKey || event.metaKey)}
        className={ROW_BUTTON}
      />
      <span className="pointer-events-none relative flex">
        <PointMark label={label} />
      </span>
      <span className={`pointer-events-none relative ${ROW_NAME}`}>{name}</span>
      {/* The first is where the line begins: none of it is behind it yet. */}
      {label !== 1 && <span className={pointDistanceClasses(isSelected || isLit)}>{distance}</span>}
      <RemovePointButton
        point={`${label}: ${name}`}
        isInHand={isSelected || isLit}
        onRemove={() => onRemove(index)}
      />
    </div>
  );
}
