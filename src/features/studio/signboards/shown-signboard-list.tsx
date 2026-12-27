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
  /** Another editor holds the route: they are read, not switched or moved. */
  isLocked: boolean;
}

const nameOf = (row: ShownSignboard) => row.signboard?.name ?? 'Old board';

/** What a board says that no route is offered any more. */
const NOT_IN_LIBRARY = 'Not in the library. Switch it off to take it away.';

/**
 * The boards on for a way, in the order commuters see them, each put in its place by its handle:
 * dragged, or moved by the arrow keys. One that is not in the library any more, or never was, is
 * listed too.
 */
export function ShownSignboardList({
  label,
  rows,
  placesOf,
  onSwitchOff,
  onMove,
  onPoint,
  isLocked,
}: ShownSignboardListProps) {
  const hintId = useId();
  const [moved, setMoved] = useState('');
  const hasOrder = rows.length > 1;
  const order = useRowOrder({
    keys: rows.map((row) => row.key),
    isDisabled: !hasOrder || isLocked,
    onMove: (key, places) => {
      const row = rows.find((r) => r.key === key);
      const index = row ? onMove(row, places) : null;
      if (!row || index === null) return;
      setMoved(`${nameOf(row)}, ${index + 1} of ${rows.length}`);
    },
  });
  return (
    <>
      <p className="text-sm/5 text-para-text-secondary">{label}</p>
      <ul aria-label={label} className="flex w-full flex-col gap-1">
        {rows.map((row) => (
          <SignboardSwitchRow
            key={row.key}
            id={row.signboard?.id ?? row.key}
            src={row.src}
            name={nameOf(row)}
            detail={
              row.signboard && !row.signboard.isTakenOut ? placesOf(row.signboard) : NOT_IN_LIBRARY
            }
            isOn
            isLocked={isLocked}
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
                  disabled={isLocked}
                  {...order.handleProps(row.key)}
                  className="relative h-4 w-2 shrink-0 cursor-grab touch-none text-para-icon-secondary *:size-full before:absolute before:-inset-x-3 before:-inset-y-3 active:cursor-grabbing disabled:cursor-default"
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
