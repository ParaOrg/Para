import { useId, type MouseEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { Ring } from '@/features/routes/geo/ring';

import { EntryPointPlacing } from './entry-point-placing';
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
 * A train's or ferry's station's entry points (the studio's Figma, G4): one row each, what looks
 * wrong, and Add, which waits for a tap on the map. Pressed from the keyboard, Add puts one at the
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
    // A click made by a key, or by a screen reader, has no press behind it to count.
    if (e.detail === 0) entryPoints.addAtMiddle();
    else entryPoints.startPlacing();
  };

  return (
    <section
      aria-labelledby={headingId}
      data-testid="entry-points"
      className="relative flex flex-col gap-2.5"
    >
      <div className="text-sm/5">
        <h3 id={headingId} className="font-bold">
          {ENTRY_POINTS_HEADING}
          {points.length > 0 && <span aria-hidden> · {points.length}</span>}
        </h3>
        <p className="mt-1 text-para-text-secondary">{ENTRY_POINTS_HINT}</p>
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
        <p className="text-sm/5 text-para-text-secondary">{NO_ENTRY_POINTS}</p>
      )}
      {warnings.missing.map((bound) => (
        <PanelWarning key={bound} text={missingWords(bound)} />
      ))}
      {isFull && (
        <p id={fullId} className="text-sm/5 text-para-text-secondary">
          {NO_MORE}
        </p>
      )}
      {isPlacing ? (
        <EntryPointPlacing entryPoints={entryPoints} />
      ) : (
        <>
          {refusal && <EntryPointRefusal refusal={refusal} />}
          <div className="grid">
            <Button
              id={ADD_ID}
              variant="secondary"
              label="Add entry point"
              onClick={handleAdd}
              disabled={isFull}
              aria-describedby={isFull ? fullId : undefined}
            />
          </div>
        </>
      )}
    </section>
  );
}
