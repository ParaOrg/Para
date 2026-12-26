import type { Ref } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { PlacePicker } from './place-picker';
import type { Place } from './places';
import { pointDistanceClasses, pointRowClasses, ROW_BUTTON } from './point-row-look';
import { RemovePointButton } from './remove-point-button';
import { useIsLit } from './use-is-lit';
import type { LitPoint } from '../drawing/lit-point';
import { PointMark } from '../drawing/point-mark';

/** An end of the line as its row reads it (useSaveEnds). */
export interface EndOfLine {
  box: HotspotRow | undefined;
  /** The picker line it shows (`choiceOfBox`), '' for none. */
  choice: string;
  isSettled: boolean;
}

interface EndRowProps {
  letter: 'A' | 'B';
  end: EndOfLine;
  /** This end is the route's head, its Origin: else its tail, its Destination. */
  isHead: boolean;
  /** The point that stands here, by its index in the drawing; null until the line has one. */
  index: number | null;
  /** How far along that point is; null with no point. */
  distance: string | null;
  /** Nothing is drawn yet, and the first click on the map goes here. */
  isNext: boolean;
  placeholder: string;
  /** The street its point stands on, which it reads while no place is picked; null to ask for one. */
  street: string | null;
  isSelected: boolean;
  isLocked: boolean;
  places: Place[];
  selectRef: Ref<HTMLSelectElement>;
  lit: LitPoint;
  onPick: (index: number, isAdding: boolean) => void;
  /** Takes the end's point off the line; absent among the route's details, where only its place is asked. */
  onRemove?: (index: number) => void;
  onChange: (choice: string) => void;
}

/**
 * Where the line starts, A, or ends, B, on the points list: its row is a point's, and its name is
 * the picker of the route's place there. The picker stands over the row's own button, which
 * covers the rest of it. A's distance is always none, so only a screen reader is told it.
 */
export function EndRow({
  letter,
  end,
  isHead,
  index,
  distance,
  isNext,
  placeholder,
  street,
  isSelected,
  isLocked,
  places,
  selectRef,
  lit,
  onPick,
  onRemove,
  onChange,
}: EndRowProps) {
  const isLit = useIsLit(lit, index);
  const label = isHead ? 'Origin' : 'Destination';
  const isInHand = isSelected || isLit;
  return (
    <div
      onPointerEnter={() => lit.set(index)}
      onPointerLeave={() => lit.set(null)}
      className={pointRowClasses({ isSelected, isLit, isNext })}
    >
      {index !== null && (
        <button
          type="button"
          aria-pressed={isSelected}
          aria-label={`Point ${letter}: ${label}, ${distance ?? ''}`}
          onClick={(event) => onPick(index, event.shiftKey || event.ctrlKey || event.metaKey)}
          onFocus={() => lit.set(index)}
          onBlur={() => lit.set(null)}
          className={ROW_BUTTON}
        />
      )}
      <span className="pointer-events-none relative flex">
        <PointMark label={letter} />
      </span>
      <PlacePicker
        ref={selectRef}
        label={label}
        placeholder={street ?? placeholder}
        places={places}
        value={end.choice}
        isSettled={end.isSettled || isNext || (street !== null && !end.choice)}
        isDisabled={isLocked}
        onChange={onChange}
        testId={isHead ? 'save-head' : 'save-tail'}
      />
      {distance !== null && letter === 'B' && (
        <span className={pointDistanceClasses(isInHand && !!onRemove)}>{distance}</span>
      )}
      {index !== null && onRemove && (
        <RemovePointButton point={letter} isInHand={isInHand} onRemove={() => onRemove(index)} />
      )}
    </div>
  );
}
