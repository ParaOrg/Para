import { useId, useState } from 'react';

import type { ShownSignboard } from './shown-signboards';
import { DragIcon } from './signboard-icons';
import { SignboardSwitchRow } from './signboard-switch-row';
import { useRowOrder } from './use-row-order';
import type { Signboard } from '../data/signboard-library-read';

interface ShownSignboardListProps {
  /** Whom they are shown to: "Shown to commuters going northbound". */
  label: string;
  rows: readonly ShownSignboard[];
  /** A signboard's places, as its row says them. */
  placesOf: (signboard: Signboard) => string;
  onSwitchOff: (row: ShownSignboard) => void;
  /** Moves a row by so many places; where it stands then, or null where it cannot go so far. */
  onMove: (row: ShownSignboard, places: number) => number | null;
  onPoint: (signboard: Signboard | null) => void;
}

const nameOf = (row: ShownSignboard) => row.signboard?.name ?? 'Unnamed signboard';

/**
 * The boards on for a way, in the order commuters see them, each put in its place by its handle:
 * dragged, or moved by the arrow keys. A file the library does not know is listed too.
 */
export function ShownSignboardList({
  label,
  rows,
  placesOf,
  onSwitchOff,
  onMove,
  onPoint,
}: ShownSignboardListProps) {
  const hintId = useId();
  const [moved, setMoved] = useState('');
  const hasOrder = rows.length > 1;
  const order = useRowOrder({
    keys: rows.map((row) => row.key),
    isDisabled: !hasOrder,
    onMove: (key, places) => {
      const row = rows.find((r) => r.key === key);
      const index = row ? onMove(row, places) : null;
      if (!row || index === null) return;
      setMoved(`${nameOf(row)}, ${index + 1} of ${rows.length}`);
    },
  });
  return (
    <>
      <p className="text-xs/4 text-text-tertiary">
        {label} · {rows.length}
      </p>
      <ul aria-label={label} className="flex w-full flex-col gap-1">
        {rows.map((row) => (
          <SignboardSwitchRow
            key={row.key}
            id={row.signboard?.id ?? row.key}
            src={row.src}
            name={nameOf(row)}
            detail={row.signboard ? placesOf(row.signboard) : 'Not in the library'}
            isOn
            onSwitch={() => onSwitchOff(row)}
            onPoint={(isPointed) => onPoint(isPointed ? row.signboard : null)}
            offset={order.offsetOf(row.key)}
            isDragged={order.draggedKey === row.key}
            handle={
              hasOrder && (
                <button
                  type="button"
                  aria-label={`Move ${nameOf(row)}`}
                  aria-describedby={hintId}
                  {...order.handleProps(row.key)}
                  className="relative h-4 w-2 shrink-0 cursor-grab touch-none text-text-tertiary *:size-full before:absolute before:-inset-x-2 before:-inset-y-3 active:cursor-grabbing"
                >
                  <DragIcon />
                </button>
              )
            }
          />
        ))}
      </ul>
      <span id={hintId} hidden>
        Drag it, or press the up and down arrow keys, to change the order.
      </span>
      <p role="status" className="sr-only">
        {moved}
      </p>
    </>
  );
}
