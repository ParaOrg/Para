import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { NewPlaceForm } from './new-place-form';
import { PointsList, type ListedEnds } from './points-list';
import type { EndKind } from './use-save-ends';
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
  /** Turns the line round; absent where it can't be. */
  onReverse?: () => void;
}

/**
 * The points the line is drawn through, A to B (Figma 5448:3118), with Reverse; under them the
 * form that makes a new place for one end.
 */
export function PointsSection({
  points,
  ends,
  directions,
  selected,
  isLocked,
  lit,
  onPick,
  onReverse,
}: PointsSectionProps) {
  const headingId = useId();
  const isMakingHead = (ends?.making === 'start') !== ends?.isFromTail;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1">
      <div className="flex h-8 items-center justify-between">
        <h3 id={headingId} className="text-base-lower font-bold text-text-primary">
          Points
        </h3>
        {onReverse && (
          <Button
            variant="plain"
            size="small"
            label="Reverse"
            firstIcon={<ReverseIcon />}
            onClick={onReverse}
          />
        )}
      </div>
      <PointsList
        points={points}
        ends={ends}
        selected={selected}
        isLocked={isLocked}
        lit={lit}
        onPick={onPick}
      />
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
