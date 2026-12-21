import type { LngLat } from '@/shared/utils/geo';

import { numberedSpots, type CheckSpot } from './check-spots';

interface CheckSpotListProps {
  spots: CheckSpot[];
  /** Whose line the drawing started from, as the words name it: "OSM’s". */
  lineOwner: string;
  /** Takes the camera to a place to check. */
  onLookAt: (at: LngLat) => void;
}

const spotWords = (spot: CheckSpot, lineOwner: string) =>
  spot.kind === 'gap'
    ? `A ${spot.metres} m gap in ${lineOwner} line, bridged by the router`
    : `The line strays up to ${spot.metres} m from ${lineOwner}`;

/**
 * How many places there are to check in a drawing seeded from a route's line (check-spots.ts),
 * and each as a button that takes the camera there, numbered in a dark dot as its dot on the map
 * is (CheckSpotMarks; Figma 5134:2811). The OSM and old Para hints share it.
 */
export function CheckSpotList({ spots, lineOwner, onLookAt }: CheckSpotListProps) {
  return (
    <>
      <p className={spots.length > 0 ? 'font-semibold text-content-primary' : undefined}>
        {spots.length === 0
          ? `Nothing to check against ${lineOwner} line yet.`
          : `${spots.length} ${spots.length === 1 ? 'place' : 'places'} to check`}
      </p>
      {spots.length > 0 && (
        <ol className="flex flex-col gap-2">
          {numberedSpots(spots).map((spot) => (
            <li key={spot.key}>
              <button
                type="button"
                onClick={() => onLookAt(spot.at)}
                className="flex w-full items-start gap-2 rounded-lg text-left hover:bg-surface-secondary focus-visible:bg-surface-secondary"
              >
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-bg-fill-inverse text-xs/4 font-bold text-content-inverse">
                  {spot.number}
                </span>
                <span className="min-w-0 flex-1">{spotWords(spot, lineOwner)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
