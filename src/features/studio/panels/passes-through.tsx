import { Fragment } from 'react';

import { CarouselStationField } from './carousel-station-field';
import type { SignboardGroup } from './hotspot-checks';

interface PassesThroughProps {
  /** The directions linked to the box, under the outline or beside it, under their route's name (groupBySignboard). */
  groups: SignboardGroup[];
  /** Of those, the directions linked only because they run beside the box (ADR 0013). */
  besideIds?: ReadonlySet<string>;
  /** The hintuan's station line, which decides what passes (servedBy): null for a jeep hintuan. */
  station?: string | null;
  /** Marks it an EDSA Carousel station or not; absent, no such choice is shown. */
  onStationChange?: (line: string | null) => void;
  /** Routes pass, but the box's bound has every one skip it: none is listed, and none is said to be missing. */
  isEverySkipped?: boolean;
}

/** The word a direction that runs beside the box carries, in the panel's secondary words' style. */
function BesideWord() {
  return <span className="text-content-disabled"> beside</span>;
}

/**
 * A hintuan's routes: a read-only preview of the directions that pass under
 * the outline, or run beside it — the polygon decides, and this shows exactly
 * what the save will write. A route whose listed ways all run beside it says
 * "beside" once, after its name; where only some of its ways do, each of
 * those says it after its own.
 */
export function PassesThrough({
  groups,
  besideIds = new Set(),
  station = null,
  onStationChange,
  isEverySkipped = false,
}: PassesThroughProps) {
  return (
    <div className="mt-4">
      {onStationChange && <CarouselStationField line={station} onChange={onStationChange} />}
      <p className="text-xs font-medium text-neutral-700">
        Passes through{' '}
        <span className="font-normal text-neutral-400">— decided by the outline</span>
      </p>
      {groups.length === 0 && !isEverySkipped && (
        <p className="mt-2 text-sm text-neutral-500">
          No saved route passes under this outline yet. It will pick up routes drawn through it
          later.
        </p>
      )}
      {groups.length > 0 && (
        <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1 text-sm">
          {groups.map((g) => {
            const isAllBeside = g.directions.every((v) => besideIds.has(v.id));
            return (
              <li key={g.routeId} className="text-neutral-700">
                <span className="font-medium text-neutral-900">{g.signboard}</span>
                {isAllBeside && <BesideWord />}
                <span className="text-neutral-500">
                  {g.directions.map((v) => (
                    <Fragment key={v.id}>
                      {' · '}
                      {v.name}
                      {!isAllBeside && besideIds.has(v.id) && <BesideWord />}
                    </Fragment>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
