import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

import { NewPlaceForm } from './new-place-form';
import { PointsList, type ListedEnds } from './points-list';
import type { EndKind } from './use-save-ends';
import { PlusSign } from '../common/map-signs';
import { ReverseIcon } from '../drawing/draw-toolbar-icons';
import type { LitPoint } from '../drawing/lit-point';
import type { PointFacts } from '../drawing/point-rows';

interface PointsSectionProps {
  points: PointFacts[];
  /** The line's two ends, and the form that makes a new place for one; null for an ikot. */
  ends:
    | (ListedEnds & {
        making: EndKind | null;
        /** Where a new place's box goes: the line's point at the end it is made for. */
        makingAt: LngLat | undefined;
        hotspots: HotspotRow[];
        closeMaking: () => void;
        handlePlaceSaved: (place: HotspotRow) => void;
      })
    | null;
  directions: DirectionRow[];
  selected: readonly number[];
  /** The ends belong to the route, so a return trip and a retried new route keep them. */
  isLocked: boolean;
  lit: LitPoint;
  onPick: (index: number, isAdding: boolean) => void;
  /** Takes a point off the line; absent among the route's details, which list the ends alone. */
  onRemove?: (index: number) => void;
  /** Turns the line round; absent where it can't be. */
  onReverse?: () => void;
  /** Goes back to adding points, once the line has reached its end; absent until then. */
  onAddPoint?: () => void;
}

/**
 * The points the line is drawn through, A to B (the studio's Figma, D2), with Reverse and Add a
 * point; under them the form that makes a new place for one end. Only the list scrolls.
 */
export function PointsSection({
  points,
  ends,
  directions,
  selected,
  isLocked,
  lit,
  onPick,
  onRemove,
  onReverse,
  onAddPoint,
}: PointsSectionProps) {
  const headingId = useId();
  const isMakingHead = (ends?.making === 'start') !== ends?.isFromTail;
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex flex-col gap-3',
        // A long line scrolls in the list, which keeps a few rows on a window with little room.
        onRemove && points.length > 3 ? 'min-h-40 shrink' : 'shrink-0',
      )}
    >
      <div className="flex min-h-5 shrink-0 items-center justify-between">
        <h3 id={headingId} className="text-sm/5 font-semibold text-para-text-primary">
          {onRemove ? 'Points' : 'Ends'}
        </h3>
        {onReverse && (
          <span className="flex">
            <Button
              variant="plain"
              size="small"
              label="Reverse"
              firstIcon={
                <span className="text-para-icon-action">
                  <ReverseIcon />
                </span>
              }
              onClick={onReverse}
            />
          </span>
        )}
      </div>
      <PointsList
        points={points}
        ends={ends}
        selected={selected}
        isLocked={isLocked}
        lit={lit}
        onPick={onPick}
        onRemove={onRemove}
      />
      {onAddPoint && (
        <span className="flex shrink-0 self-start">
          <Button
            variant="plain"
            label="Add a point"
            firstIcon={<PlusSign />}
            onClick={onAddPoint}
          />
        </span>
      )}
      {ends?.making && ends.makingAt && (
        <NewPlaceForm
          key={ends.making}
          end={isMakingHead ? 'Head' : 'Tail'}
          centre={ends.makingAt}
          defaultKind={isMakingHead ? 'terminal' : 'hintuan'}
          hotspots={ends.hotspots}
          directions={directions}
          onSaved={ends.handlePlaceSaved}
          onCancel={ends.closeMaking}
        />
      )}
    </section>
  );
}
