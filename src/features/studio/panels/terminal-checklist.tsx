import { LOOP_WORD, type DirectionRow } from '@/features/routes/model/routes';

import type { SignboardGroup } from './hotspot-checks';
import { directionWay, groupTitle } from './route-directions';

interface TerminalChecklistProps {
  /** Every direction, under its route's name (groupBySignboard). */
  groups: SignboardGroup<DirectionRow>[];
  /** The directions ticked: pre-ticked, then the owner's choice. */
  ticked: ReadonlySet<string>;
  onToggle: (directionId: string) => void;
  /** An ikot is saved, which the list leaves out. */
  hasIkot?: boolean;
}

/**
 * A terminal's routes (the studio's Figma, G2): a checklist of every direction, pre-ticked with the
 * ones that start inside the outline; the owner decides.
 */
export function TerminalChecklist({
  groups,
  ticked,
  onToggle,
  hasIkot = false,
}: TerminalChecklistProps) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2 text-sm/5">
      <legend className="font-bold">Routes that stage here</legend>
      <p className="mt-1 text-para-text-secondary">
        {groups.length === 0
          ? 'No saved routes yet.'
          : 'Already ticked: routes that start inside the outline.'}
      </p>
      {groups.length > 0 && (
        <ul className="flex max-h-72 flex-col gap-3 overflow-y-auto pr-1">
          {groups.map((group) => (
            <li key={group.routeId}>
              <p className="font-medium">{groupTitle(group)}</p>
              <ul className="mt-1">
                {group.directions.map((v) => (
                  <li key={v.id}>
                    <label className="flex cursor-pointer items-center gap-2 py-1 text-base">
                      <input
                        type="checkbox"
                        className="size-5"
                        checked={ticked.has(v.id)}
                        onChange={() => onToggle(v.id)}
                      />
                      {directionWay(v)}
                    </label>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {hasIkot && (
        <p className="text-para-text-secondary">
          An {LOOP_WORD.toLowerCase()} links the terminals on it by itself.
        </p>
      )}
    </fieldset>
  );
}
