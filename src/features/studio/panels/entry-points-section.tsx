import { useId, type MouseEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { Ring } from '@/features/routes/geo/ring';

import { EntryPointRow } from './entry-point-row';
import { PanelWarning } from './panel-warning';
import { fromMiddle, stationWarnings } from '../drawing/entry-point-checks';
import { EntryPointRefusal } from '../drawing/entry-point-refusal';
import {
  countWords,
  ENTRY_POINTS_HEADING,
  ENTRY_POINTS_HINT,
  missingWords,
  NO_ENTRY_POINTS,
  NO_MORE,
  PLACING_KEYS,
} from '../drawing/entry-point-words';
import { MOST_ENTRY_POINTS } from '../drawing/station-entry-points';
import type { EntryPoints } from '../drawing/use-entry-points';
import { ADD_ID } from '../drawing/use-focus-after';

interface EntryPointsSectionProps {
  entryPoints: EntryPoints;
  /** The station's box, which every distance is measured from. */
  ring: Ring;
}

/**
 * A train's or ferry's station's entry points (Figma 5417:3889): one row each, what looks wrong,
 * and Add, which waits for a tap on the map. Pressed from the keyboard, Add puts one at the
 * station's middle instead, for the arrow keys to move. No warning blocks a save.
 */
export function EntryPointsSection({ entryPoints, ring }: EntryPointsSectionProps) {
  const headingId = useId();
  const fullId = useId();
  const { station, isPlacing, refusal, selectedId } = entryPoints;
  if (!station) return null;
  const { line, points } = station;
  const warnings = stationWarnings(station, ring);
  const isFull = points.length >= MOST_ENTRY_POINTS;

  const handleAdd = (e: MouseEvent) => {
    if (isPlacing) entryPoints.stopPlacing();
    // A click made by a key, or by a screen reader, has no press behind it to count.
    else if (e.detail === 0) entryPoints.addAtMiddle();
    else entryPoints.startPlacing();
  };

  return (
    <section
      aria-labelledby={headingId}
      data-testid="entry-points"
      className="relative flex flex-col gap-2.5"
    >
      <div>
        <div className="flex items-baseline gap-2">
          <h3 id={headingId} className="text-base-lower/6 font-semibold text-text-primary">
            {ENTRY_POINTS_HEADING}
          </h3>
          {(points.length > 0 || isPlacing) && (
            <span aria-hidden className="text-sm/5 text-text-tertiary">
              {points.length}
            </span>
          )}
        </div>
        <p className="text-xs/4 text-text-tertiary">{ENTRY_POINTS_HINT}</p>
      </div>
      <p role="status" className="sr-only">
        {countWords(points.length, warnings.count)}
      </p>

      {points.length > 0 && (
        <ul className="flex flex-col gap-2.5">
          {points.map((point) => (
            <EntryPointRow
              key={point.id}
              line={line}
              point={point}
              from={fromMiddle(point.at, ring)}
              warnings={warnings.byId.get(point.id)}
              isSelected={point.id === selectedId}
              onSelect={() => entryPoints.select(point.id)}
              onBoundChange={(bound) => entryPoints.setBound(point.id, bound)}
              onDelete={() => entryPoints.remove(point.id)}
            />
          ))}
        </ul>
      )}
      {points.length === 0 && !isPlacing && (
        <p className="text-sm/5 text-text-secondary">{NO_ENTRY_POINTS}</p>
      )}
      {warnings.missing.map((bound) => (
        <PanelWarning key={bound} text={missingWords(bound)} />
      ))}
      {isPlacing && (
        <p className="rounded-xl-lower bg-brand-surface-pale px-3 py-2.5 text-sm/5 font-semibold text-brand-surface">
          {PLACING_KEYS}
        </p>
      )}
      {refusal && <EntryPointRefusal refusal={refusal} />}
      {isFull && (
        <p id={fullId} className="text-sm text-content-quaternary">
          {NO_MORE}
        </p>
      )}
      <div className="grid">
        <Button
          id={ADD_ID}
          variant="secondary"
          label={isPlacing ? 'Cancel' : 'Add entry point'}
          onClick={handleAdd}
          disabled={isFull && !isPlacing}
          aria-describedby={isFull ? fullId : undefined}
        />
      </div>
    </section>
  );
}
