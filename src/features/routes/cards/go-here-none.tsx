import type { NearestPlace, PlanEnd } from '../model/nearest-para-places';
import { distanceInWords } from '../model/walk-words';
import { boxIcon, boxKindWords } from '../search/box-kind';
import { SearchTypeIcon } from '../search/search-type-icon';

interface GoHereNoneProps {
  /** The place asked for. */
  placeName: string;
  /** The other end: "here", or the start picked with location off. */
  hereName: string;
  /** Swapped: the ride asked for leaves from the place. */
  isFromPlace: boolean;
  /** The Para places nearest to it that one ride does go to, nearest first. */
  nearest: readonly NearestPlace[];
  onPlan: (place: PlanEnd) => void;
}

/**
 * No single ride between the two ends (Figma frame 10): said plainly, with the Para places nearest
 * to the place that have one, each planned to with a tap.
 */
export function GoHereNone({ placeName, hereName, isFromPlace, nearest, onPlan }: GoHereNoneProps) {
  const ride = isFromPlace
    ? `from ${placeName} to ${hereName}`
    : `from ${hereName} to ${placeName}`;
  return (
    <>
      <div className="flex flex-col gap-1.5 px-4 py-3">
        <h3 className="text-base-lower font-semibold text-text-primary">
          No one-ride way there yet
        </h3>
        <p className="text-sm/5 wrap-break-word text-text-secondary">
          Para has no single ride {ride} within 1 km of both ends.
          {nearest.length > 0 &&
            ` These Para places are nearest to it; tap one to plan ${isFromPlace ? 'from' : 'to'} it instead.`}
        </p>
      </div>
      {nearest.length > 0 && (
        <>
          <h3 className="px-4 pt-3 pb-1 text-xs/4 font-semibold wrap-break-word text-text-secondary">
            {`Nearest places with a ride ${isFromPlace ? 'to' : 'from'} ${hereName}`}
          </h3>
          <ul>
            {nearest.map(({ hotspot, name, distanceM }) => (
              <li key={hotspot.id}>
                <button
                  type="button"
                  onClick={() =>
                    onPlan({ name, at: hotspot.point.coordinates, hotspotId: hotspot.id })
                  }
                  className="flex w-full items-center gap-3 py-2 pr-3 pl-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-surface focus-visible:ring-inset"
                >
                  <SearchTypeIcon kind={boxIcon(hotspot)} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm/5">
                    <span className="truncate text-text-primary">{name}</span>
                    <span className="truncate text-text-secondary">
                      {`${boxKindWords(hotspot)} · ${distanceInWords(distanceM)} from ${placeName}`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
