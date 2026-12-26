import type { MapLibreMap } from 'maplibre-gl';
import { useId, useState, type ReactNode, type SyntheticEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { HotspotRow } from '@/features/routes/model/hotspots';

import { ChosenHotspotMark } from './chosen-hotspot-mark';
import { SignboardHotspots } from './signboard-hotspots';
import { SignboardNameField } from './signboard-name-field';
import { hotspotsOf, withPlaceToggled } from './signboard-places';
import { useHotspotPicking } from './use-hotspot-picking';
import type { SignboardFacts, SignboardToSave } from '../data/signboard-library-write';
import { BusyButton } from '../panels/busy-button';
import { groupPlaces, placeOfBox } from '../panels/places';

interface SignboardFormProps {
  /** The signboard's as they are saved; empty for a new one. */
  initial: SignboardFacts;
  hotspots: HotspotRow[];
  /** Beside the form on a computer, to pick a hotspot on; null where the form covers it. */
  map: MapLibreMap | null;
  /** Above the fields: the picture. */
  picture: ReactNode;
  /** Under them: the routes that show it. */
  children?: ReactNode;
  /** Why it was not saved. */
  problem: string | null;
  isSaving: boolean;
  onSave: (facts: Omit<SignboardToSave, 'id' | 'picture'>) => void;
  onCancel: () => void;
}

/** A signboard's name and hotspots, over a footer that stays at the panel's foot (Figma 5485:10417). */
export function SignboardForm({
  initial,
  hotspots,
  map,
  picture,
  children,
  problem,
  isSaving,
  onSave,
  onCancel,
}: SignboardFormProps) {
  const formId = useId();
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
  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    const facts = { name: name.trim(), hotspotIds };
    setIsNameMissing(facts.name === '');
    if (facts.name === '') return;
    onSave({ ...facts, mayStandAs });
    setMayStandAs((now) => [...now, facts]);
  };
  return (
    <>
      <form
        id={formId}
        noValidate
        onSubmit={handleSubmit}
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4"
      >
        {picture}
        <SignboardNameField
          value={name}
          error={isNameMissing ? 'Give the signboard a name.' : null}
          onChange={(text) => {
            setName(text);
            setIsNameMissing(false);
          }}
        />
        <SignboardHotspots
          hotspots={hotspots}
          chosenIds={hotspotIds}
          hasMap={map !== null}
          onChange={setHotspotIds}
        />
        {children}
      </form>
      <div className="flex shrink-0 flex-col gap-2 border-t border-stroke-secondary p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {problem && (
          <p role="alert" className="text-sm/5 text-content-error">
            {problem}
          </p>
        )}
        <div className="flex gap-2 *:first:flex-1">
          <BusyButton
            isBusy={isSaving}
            type="submit"
            form={formId}
            variant="primary"
            size="small"
            label={isSaving ? 'Saving…' : 'Save signboard'}
            aria-disabled={isSaving}
          />
          <Button variant="secondary" size="small" label="Cancel" onClick={onCancel} />
        </div>
      </div>
      {map &&
        hotspotsOf(hotspotIds, hotspots).map((hotspot) => (
          <ChosenHotspotMark key={hotspot.id} map={map} hotspot={hotspot} />
        ))}
    </>
  );
}
