import type { MapLibreMap } from 'maplibre-gl';
import { useId } from 'react';

import { Switch } from '@/design-system/primitives/switch';

import { SettingsRow } from './settings-row';
import { SettingsSection } from './settings-section';
import { SettingsSelect } from './settings-select';
import { pickBasemap, setLabelsShown, useMapLook } from '../common/map-look';
import { STUDIO_BASEMAP_THUMBNAILS } from '../drawing/studio-basemap-thumbnails';
import { STUDIO_BASEMAPS } from '../drawing/studio-basemaps';

const DESIGNS = STUDIO_BASEMAPS.map(({ id, label }) => ({ value: id, label }));

interface MapSettingsProps {
  /** The studio's map; null while it is still coming, when its look can't be changed yet. */
  map: MapLibreMap | null;
  /** A choice was made, and whether this device keeps it. */
  onSaved: (isKept: boolean) => void;
}

/** Settings' Map: the design it is drawn in and its names, as the map tools' own card has them. */
export function MapSettings({ map, onSaved }: MapSettingsProps) {
  const { basemap, areLabelsShown } = useMapLook();
  const labelsId = useId();
  const handleDesign = (id: string) => {
    const picked = STUDIO_BASEMAPS.find((design) => design.id === id);
    if (map && picked) onSaved(pickBasemap(map, picked));
  };
  return (
    <SettingsSection title="Map">
      <SettingsSelect
        title="Map design"
        value={basemap.id}
        options={DESIGNS}
        picture={STUDIO_BASEMAP_THUMBNAILS[basemap.id]}
        isDisabled={!map}
        onChange={handleDesign}
      />
      <SettingsRow
        titleId={labelsId}
        title="Location Labels"
        detail="Names of streets, areas and places"
      >
        <Switch
          state={areLabelsShown ? 'on' : 'rest'}
          labelledBy={labelsId}
          disabled={!map}
          onClick={() => map && onSaved(setLabelsShown(map, !areLabelsShown))}
        />
      </SettingsRow>
    </SettingsSection>
  );
}
