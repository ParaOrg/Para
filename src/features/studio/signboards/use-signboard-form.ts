import type { MapLibreMap } from 'maplibre-gl';
import { useId, useState, type SyntheticEvent } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { withPlaceToggled } from './signboard-places';
import { useHotspotPicking } from './use-hotspot-picking';
import type { SignboardFacts, SignboardToSave } from '../data/signboard-library-write';
import { groupPlaces, placeOfBox } from '../panels/places';

interface SignboardFormOptions {
  /** The signboard's as they are saved; empty for a new one. */
  initial: SignboardFacts;
  hotspots: HotspotRow[];
  /** The map to pick a hotspot on; null where the form covers it, or has no hotspots to ask yet. */
  map: MapLibreMap | null;
  isSaving: boolean;
  onSave: (facts: Omit<SignboardToSave, 'id' | 'picture'>) => void;
}

/** What is typed and picked of a signboard, for its fields and its Save, which stand apart. */
export interface SignboardForm {
  /** The form's own id: Save stands outside it, at the panel's foot. */
  id: string;
  name: string;
  isNameMissing: boolean;
  hotspotIds: readonly string[];
  setName: (name: string) => void;
  setHotspotIds: (hotspotIds: string[]) => void;
  handleSubmit: (event: SyntheticEvent<HTMLFormElement>) => void;
}

/** A signboard's name and hotspots while they are changed, picked on the map too. */
export function useSignboardForm({
  initial,
  hotspots,
  map,
  isSaving,
  onSave,
}: SignboardFormOptions): SignboardForm {
  const id = useId();
  // Held as it was: the library read again under the form may have another editor's changes.
  const [mayStandAs, setMayStandAs] = useState<readonly SignboardFacts[]>([
    { name: initial.name, hotspotIds: initial.hotspotIds },
  ]);
  const [name, setName] = useState(initial.name);
  const [hotspotIds, setHotspotIds] = useState<string[]>([...initial.hotspotIds]);
  const [isNameMissing, setIsNameMissing] = useState(false);
  useHotspotPicking(map, (hotspotId) => {
    const place = placeOfBox(groupPlaces(hotspots), hotspotId);
    if (place) setHotspotIds((now) => withPlaceToggled(now, place));
  });
  return {
    id,
    name,
    isNameMissing,
    hotspotIds,
    setName: (text) => {
      setName(text);
      setIsNameMissing(false);
    },
    setHotspotIds,
    handleSubmit: (event) => {
      event.preventDefault();
      if (isSaving) return;
      const facts = { name: name.trim(), hotspotIds };
      setIsNameMissing(facts.name === '');
      if (facts.name === '') return;
      onSave({ ...facts, mayStandAs });
      setMayStandAs((now) => [...now, facts]);
    },
  };
}
