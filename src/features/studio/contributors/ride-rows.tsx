import { useId } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import type { LineOffer } from './line-offer';
import { PANEL_HEADING } from './panel-look';
import type { Stretch } from './recording-stretches';
import { RideRow } from './ride-row';

interface RideRowsProps {
  stretches: readonly Stretch[];
  offer: LineOffer;
  vehicle: string | null;
  isStarting: boolean;
  onUse: (line: readonly LngLat[], ride: Stretch) => void;
  highlightedPiece: number | null;
  onHighlight: (piece: number | null) => void;
}

/**
 * A recording's walks and rides, a row each, where there is more than one. With several rides to
 * use, each has its own Use, and pointing at one lights it on the map.
 */
export function RideRows({
  stretches,
  offer,
  vehicle,
  isStarting,
  onUse,
  highlightedPiece,
  onHighlight,
}: RideRowsProps) {
  const headingId = useId();
  if (stretches.length < 2) return null;
  const hasChoice = offer.kind === 'rides';
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className={PANEL_HEADING}>
        Walks and rides
      </h3>
      {hasChoice && (
        <p className="text-sm/5 text-para-text-secondary">
          Walking is left out: each ride can be used on its own.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {stretches.map((stretch) => {
          const { line, piece } = stretch;
          return (
            <RideRow
              key={piece}
              stretch={stretch}
              vehicle={vehicle}
              onUse={hasChoice ? () => line && onUse(line, stretch) : undefined}
              isStarting={isStarting}
              isLit={piece === highlightedPiece}
              onHighlight={onHighlight}
            />
          );
        })}
      </ul>
    </section>
  );
}
