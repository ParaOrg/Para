import { memo, type Ref } from 'react';

import { cn } from '@/shared/utils/cn';

import { EndRow, type EndOfLine } from './end-row';
import type { Place } from './places';
import { PointRow } from './point-row';
import { ROW_ROOM } from './point-row-look';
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
  /** Takes a point off the line; absent among the route's details, which list the ends alone. */
  onRemove?: (index: number) => void;
}

/** A line of more points than this stands closer together (D6). */
const LONG_LINE = 20;

/**
 * The line's points, A to B (the studio's Figma, D2): each with its street and how far along it is,
 * and the two ends with the places the route runs between. While the line has not reached its end,
 * B follows the last point and says where it is headed. A long line scrolls inside the list. With
 * nothing to remove them, only the ends are listed, for their places to be picked.
 */
export function PointsList({
  points,
  ends,
  selected,
  isLocked,
  lit,
  onPick,
  onRemove,
}: PointsListProps) {
  const listRef = useListScroll(points.length, selected.length === 1 ? selected[0] : null);
  const [first] = points;
  const last = ends?.isEndReached ? points.at(-1) : undefined;
  const between = onRemove ? points.filter((p) => (!ends || p !== first) && p !== last) : [];

  const endRow = (letter: 'A' | 'B', at: PointFacts | undefined, listed: ListedEnds) => (
    <li {...{ [ROW_POINT]: at?.index }} className="shrink-0">
      <EndRow
        letter={letter}
        end={letter === 'A' ? listed.start : listed.end}
        isHead={(letter === 'A') !== listed.isFromTail}
        index={at?.index ?? null}
        distance={at?.distance ?? null}
        isNext={letter === 'A' && points.length === 0}
        placeholder={placeholderOf(letter, points.length)}
        street={onRemove && at ? at.name : null}
        isSelected={!!at && selected.includes(at.index)}
        isLocked={isLocked}
        places={listed.places}
        selectRef={letter === 'A' ? listed.startSelect : listed.endSelect}
        lit={lit}
        onPick={onPick}
        onRemove={onRemove}
        onChange={(choice) => listed.pickChoice(letter === 'A' ? 'start' : 'end', choice)}
      />
    </li>
  );

  return (
    <ol
      ref={listRef}
      data-testid="points-list"
      className={cn(
        // Room for a row's ring, which the list would cut off as it scrolls.
        '-m-1 flex min-h-0 flex-col overflow-y-auto overscroll-contain p-1',
        points.length > LONG_LINE ? 'gap-2' : 'gap-3',
      )}
    >
      {ends && endRow('A', first, ends)}
      {onRemove &&
        between.map((point) => (
          <li
            key={point.index}
            {...{ [ROW_POINT]: point.index }}
            className={`shrink-0 [contain-intrinsic-height:3.25rem] [content-visibility:auto] ${ROW_ROOM}`}
          >
            <MemoizedPointRow
              index={point.index}
              label={point.label}
              name={point.name}
              distance={point.distance}
              isSelected={selected.includes(point.index)}
              lit={lit}
              onPick={onPick}
              onRemove={onRemove}
            />
          </li>
        ))}
      {ends && endRow('B', last, ends)}
    </ol>
  );
}

function placeholderOf(letter: 'A' | 'B', count: number): string {
  if (letter === 'B') return 'Where does it end?';
  return count === 0 ? 'Where does it start?' : 'Pick where it starts';
}
