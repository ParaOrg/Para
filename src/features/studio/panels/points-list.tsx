import { memo, type Ref } from 'react';

import { EndRow, type EndOfLine } from './end-row';
import type { Place } from './places';
import { PointRow } from './point-row';
import { ROW_POINT, useListScroll } from './use-list-scroll';
import type { LitPoint } from '../drawing/lit-point';
import type { PointFacts } from '../drawing/point-rows';

// A long line has hundreds of points, and each edit draws the list again: a row whose own point
// did not change keeps its render.
const MemoizedPointRow = memo(PointRow);

/** What the list reads of the line's two ends (useSaveEnds); null for an ikot, which has none. */
export interface ListedEnds {
  start: EndOfLine;
  end: EndOfLine;
  /** The line has reached where it ends: its last point is B. */
  isEndReached: boolean;
  /** The jeeps leave from the route's tail, its Destination. */
  isFromTail: boolean;
  places: Place[];
  startSelect: Ref<HTMLSelectElement>;
  endSelect: Ref<HTMLSelectElement>;
  pickChoice: (kind: 'start' | 'end', choice: string) => void;
}

interface PointsListProps {
  /** Every point, in the jeeps' order (pointFacts). */
  points: PointFacts[];
  ends: ListedEnds | null;
  /** The points selected, by index in the drawing. */
  selected: readonly number[];
  /** The ends are the route's own: a return trip keeps them. */
  isLocked: boolean;
  lit: LitPoint;
  onPick: (index: number, isAdding: boolean) => void;
}

/**
 * The line's points, A to B (Figma 5448:3118): each with its street and how far along it is, and
 * the two ends with the places the route runs between. While the line has not reached its end, B
 * follows the last point and says where it is headed. A long line scrolls inside the list.
 */
export function PointsList({ points, ends, selected, isLocked, lit, onPick }: PointsListProps) {
  const listRef = useListScroll(points.length, selected.length === 1 ? selected[0] : null);
  const [first] = points;
  const last = ends?.isEndReached ? points.at(-1) : undefined;
  const between = points.filter((p) => (!ends || p !== first) && p !== last);

  const endRow = (letter: 'A' | 'B', at: PointFacts | undefined, listed: ListedEnds) => (
    <li {...{ [ROW_POINT]: at?.index }}>
      <EndRow
        letter={letter}
        end={letter === 'A' ? listed.start : listed.end}
        isHead={(letter === 'A') !== listed.isFromTail}
        index={at?.index ?? null}
        distance={at?.distance ?? null}
        isNext={letter === 'A' && points.length === 0}
        placeholder={placeholderOf(letter, points.length)}
        isSelected={!!at && selected.includes(at.index)}
        isLocked={isLocked}
        places={listed.places}
        selectRef={letter === 'A' ? listed.startSelect : listed.endSelect}
        lit={lit}
        onPick={onPick}
        onChange={(choice) => listed.pickChoice(letter === 'A' ? 'start' : 'end', choice)}
      />
    </li>
  );

  return (
    <ol
      ref={listRef}
      data-testid="points-list"
      className="flex max-h-93 flex-col gap-1 overflow-y-auto overscroll-contain"
    >
      {ends && endRow('A', first, ends)}
      {between.map((point) => (
        <li
          key={point.index}
          {...{ [ROW_POINT]: point.index }}
          className="shrink-0 [contain-intrinsic-height:2.5rem] [content-visibility:auto]"
        >
          <MemoizedPointRow
            index={point.index}
            label={point.label}
            name={point.name}
            distance={point.distance}
            isSelected={selected.includes(point.index)}
            lit={lit}
            onPick={onPick}
          />
        </li>
      ))}
      {ends && endRow('B', last, ends)}
    </ol>
  );
}

function placeholderOf(letter: 'A' | 'B', count: number): string {
  if (letter === 'B') return 'Where it ends';
  return count === 0 ? 'Click the map where it starts' : 'Pick where it starts';
}
