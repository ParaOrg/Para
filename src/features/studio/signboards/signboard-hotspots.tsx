import { useId } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { CloseIcon } from '@/shared/ui/route-icons';

import { HotspotField } from './hotspot-field';
import { kindOfPlace, withPlaceToggled } from './signboard-places';
import { SearchTile } from '../maps/search-tile';
import { KIND_WORD } from '../panels/place-summary';
import { groupPlaces } from '../panels/places';

interface SignboardHotspotsProps {
  hotspots: HotspotRow[];
  chosenIds: readonly string[];
  /** The map is beside the form, to pick on too. */
  hasMap: boolean;
  onChange: (hotspotIds: string[]) => void;
}

/** The places a signboard belongs to (Figma 69:1690): each on a row to take off, and a field to add one. */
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
        <h3 id={labelId} className="text-sm/5 font-semibold text-para-text-primary">
          Hotspots
        </h3>
        <p className="text-sm/5 text-para-text-secondary">
          Routes that pass one of these are offered this signboard.
        </p>
      </div>
      {chosen.length > 0 && (
        <ul aria-labelledby={labelId} className="flex flex-col gap-1">
          {chosen.map((place) => (
            <li key={place.key} data-testid="chosen-place" className="flex items-center gap-3 p-2">
              <SearchTile kind={kindOfPlace(place)} />
              <span className="flex min-w-0 flex-1 flex-col break-words">
                <span className="text-base/6 font-medium text-para-text-primary">
                  {place.label}
                </span>
                <span className="text-sm/5 text-para-text-secondary">
                  {KIND_WORD[kindOfPlace(place)]}
                </span>
              </span>
              <IconButton
                variant="plain"
                size="small"
                tooltip="top"
                label={`Take off ${place.label}`}
                icon={<CloseIcon />}
                onClick={() => {
                  const boxIds = new Set(place.boxes.map((box) => box.id));
                  onChange(chosenIds.filter((id) => !boxIds.has(id)));
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <HotspotField
        places={places}
        chosenIds={chosenIds}
        onAdd={(place) => onChange(withPlaceToggled(chosenIds, place))}
      />
      {hasMap && <p className="text-sm/5 text-para-text-secondary">Or click one on the map.</p>}
    </section>
  );
}
