import { useId } from 'react';

import { PinIcon } from '@/features/routes/search/search-icons';
import type { LngLat } from '@/shared/utils/geo';

import { CHECK_SPOT_DOT } from './check-spot-look';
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
 * The places to check in a drawing seeded from a route's line (check-spots.ts), each a button that
 * takes the camera there, numbered as its dot on the map is (CheckSpotMarks; Figma 72:955). The OSM
 * and old Para hints share it.
 */
export function CheckSpotList({ spots, lineOwner, onLookAt }: CheckSpotListProps) {
  const headingId = useId();
  return (
    <div className="flex flex-col gap-1">
      <h4 id={headingId} className="text-sm/5 font-semibold text-para-text-primary">
        Places to check{spots.length > 0 && ` · ${spots.length}`}
      </h4>
      {spots.length === 0 ? (
        <p>Nothing to check against {lineOwner} line yet.</p>
      ) : (
        <ol aria-labelledby={headingId} className="flex flex-col gap-1">
          {numberedSpots(spots).map((spot) => (
            <li key={spot.key}>
              <button
                type="button"
                onClick={() => onLookAt(spot.at)}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left text-para-text-primary hover:bg-para-surface-hover"
              >
                <span className={CHECK_SPOT_DOT}>{spot.number}</span>
                <span className="min-w-0 flex-1">{spotWords(spot, lineOwner)}</span>
                <span aria-hidden className="size-4 shrink-0 text-para-icon-secondary *:size-full">
                  <PinIcon />
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
