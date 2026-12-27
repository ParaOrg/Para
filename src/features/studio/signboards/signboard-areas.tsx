import { useId } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { AreaField } from './area-field';
import { ChosenArea } from './chosen-area';
import { withPlaceToggled } from './signboard-places';
import { groupPlaces } from '../panels/places';

interface SignboardAreasProps {
  hotspots: HotspotRow[];
  chosenIds: readonly string[];
  /** The map is beside the form, to pick on too. */
  hasMap: boolean;
  onChange: (hotspotIds: string[]) => void;
}

/**
 * The hintuan areas a signboard belongs to (Figma 171:2434): each on a row to look into or take
 * off, and a field to add one. An area is every hotspot with the same everyday name.
 */
export function SignboardAreas({ hotspots, chosenIds, hasMap, onChange }: SignboardAreasProps) {
  const labelId = useId();
  const places = groupPlaces(hotspots);
  const chosen = places.filter((place) => place.boxes.some((box) => chosenIds.includes(box.id)));
  return (
    <section aria-labelledby={labelId} className="flex w-full flex-col gap-2">
      <div className="flex flex-col gap-1">
        <h3 id={labelId} className="text-sm/5 font-semibold text-para-text-primary">
          Hintuan areas
        </h3>
        <p className="text-sm/5 text-para-text-secondary">
          Routes that pass any hintuan in the area are offered this signboard.
        </p>
      </div>
      {chosen.length > 0 && (
        <ul aria-labelledby={labelId} className="flex flex-col gap-1">
          {chosen.map((place) => (
            <ChosenArea
              key={place.key}
              place={place}
              onTakeOff={() => onChange(withPlaceToggled(chosenIds, place))}
            />
          ))}
        </ul>
      )}
      <AreaField
        places={places}
        chosenIds={chosenIds}
        onAdd={(place) => onChange(withPlaceToggled(chosenIds, place))}
      />
      {hasMap && (
        <p className="text-sm/5 text-para-text-secondary">
          Or click any hintuan on the map: its whole area comes with it.
        </p>
      )}
    </section>
  );
}
