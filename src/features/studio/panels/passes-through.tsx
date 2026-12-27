import type { DirectionRow } from '@/features/routes/model/routes';

import type { SignboardGroup } from './hotspot-checks';
import { directionWay, groupTitle } from './route-directions';

interface PassesThroughProps {
  /** The directions linked to the box, under the outline or beside it, under their route's name (groupBySignboard). */
  groups: SignboardGroup<DirectionRow>[];
  /** Of those, the directions linked only because they run beside the box (ADR 0013). */
  besideIds?: ReadonlySet<string>;
  /** The lines near the outline are still being read, so an empty list says nothing yet. */
  isReading?: boolean;
  /** Routes pass, but the box's bound has every one skip it, which the bound's own list says. */
  isEverySkipped?: boolean;
}

/**
 * A hintuan's routes (the studio's Figma, G3), read-only: the directions that pass under the
 * outline, or run beside it, and stop there. Its outline, its station line, its place and its bound
 * decide, and this shows exactly what the save will write. With none to list it says so, but while
 * the lines are read or where the bound is why.
 */
export function PassesThrough({
  groups,
  besideIds = new Set(),
  isReading = false,
  isEverySkipped = false,
}: PassesThroughProps) {
  const isEmpty = groups.length === 0;
  if (isEmpty && (isReading || isEverySkipped)) return null;
  return (
    <section data-testid="passes-through" className="flex flex-col gap-2 text-sm/5">
      <h3 className="font-bold">Passes through</h3>
      <p className="text-para-text-secondary">
        {isEmpty
          ? 'No saved route passes under this outline yet. It will pick up routes drawn through it later.'
          : 'Decided by the outline.'}
      </p>
      {!isEmpty && (
        <ul className="flex flex-col gap-2.5">
          {groups.map((group) => (
            <li key={group.routeId}>
              <p className="font-medium">{groupTitle(group)}</p>
              <ul className="text-para-text-secondary">
                {group.directions.map((v) => (
                  <li key={v.id}>
                    {directionWay(v)}
                    {besideIds.has(v.id) && ' · runs beside the box'}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
