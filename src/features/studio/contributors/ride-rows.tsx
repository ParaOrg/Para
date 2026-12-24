import type { LngLat } from '@/shared/utils/geo';

import type { LineOffer } from './line-offer';
import type { Stretch } from './recording-stretches';
import { RideRow } from './ride-row';

interface RideRowsProps {
  stretches: readonly Stretch[];
  offer: LineOffer;
  vehicle: string | null;
  isStarting: boolean;
  onUse: (line: readonly LngLat[]) => void;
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
  if (stretches.length < 2) return null;
  const hasChoice = offer.kind === 'rides';
  return (
    <section aria-label="Walks and rides" className="flex flex-col gap-2">
      {hasChoice && (
        <>
          <h3 className="text-base/6 font-bold text-text-primary">{offer.count} rides in it</h3>
          <p className="text-sm/5 text-text-secondary">
            Walking is left out: each ride can be used on its own.
          </p>
        </>
      )}
      <ul className={hasChoice ? 'flex flex-col gap-2' : 'flex flex-col gap-1.5'}>
        {stretches.map((stretch) => {
          const { line, piece } = stretch;
          return (
            <RideRow
              key={piece}
              stretch={stretch}
              vehicle={vehicle}
              onUse={hasChoice ? () => line && onUse(line) : undefined}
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
