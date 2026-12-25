import { useId } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import { CloseIcon } from '@/shared/ui/route-icons';

import { HotspotDisc } from './hotspot-disc';
import { HotspotField } from './hotspot-field';
import { withPlaceToggled } from './signboard-places';
import { groupPlaces } from '../panels/places';

interface SignboardHotspotsProps {
  hotspots: HotspotRow[];
  chosenIds: readonly string[];
  hasMap: boolean;
  onChange: (hotspotIds: string[]) => void;
}

/** The places a signboard belongs to (Figma 5485:10417): each on a row to take off, and a field to add one. */
export function SignboardHotspots({
  hotspots,
  chosenIds,
  hasMap,
  onChange,
}: SignboardHotspotsProps) {
  const labelId = useId();
  const places = groupPlaces(hotspots);
  const chosen = places.filter((place) => place.boxes.some((box) => chosenIds.includes(box.id)));
  return (
    <section aria-labelledby={labelId} className="flex w-full flex-col gap-2">
      <div className="flex flex-col gap-1">
        <h3 id={labelId} className="text-sm/5 font-semibold text-text-primary">
          Hotspots
        </h3>
        <p className="text-xs/4 text-text-tertiary">
          Routes that pass one of these are offered this signboard.
        </p>
      </div>
      {chosen.length > 0 && (
        <ul aria-labelledby={labelId} className="flex flex-col gap-2">
          {chosen.map((place) => (
            <li
              key={place.key}
              data-testid="chosen-place"
              className="flex items-center gap-2.5 rounded-lg bg-bg-surface-secondary px-2.5 py-2"
            >
              <HotspotDisc kind={place.terminals.length > 0 ? 'terminal' : 'hintuan'} />
              <span className="min-w-0 flex-1 truncate text-sm/5 font-medium text-text-primary">
                {place.label}
              </span>
              <button
                type="button"
                aria-label={`Take off ${place.label}`}
                onClick={() => {
                  const boxIds = new Set(place.boxes.map((box) => box.id));
                  onChange(chosenIds.filter((id) => !boxIds.has(id)));
                }}
                className="relative size-4 shrink-0 text-text-secondary *:size-full before:absolute before:-inset-2.5"
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      <HotspotField
        places={places}
        chosenIds={chosenIds}
        hasMap={hasMap}
        onAdd={(place) => onChange(withPlaceToggled(chosenIds, place))}
      />
    </section>
  );
}
