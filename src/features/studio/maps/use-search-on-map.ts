import type { MapLibreMap } from 'maplibre-gl';

import type { SearchRow } from '@/features/routes/search/search-rows';
import type { StreetLoaders } from '@/features/routes/search/street-files';
import { useAreaBoundary } from '@/features/routes/search/use-area-boundary';
import type { AreaLoaders, AreaSource } from '@/features/routes/search/use-areas';

import type { RecentSearch } from './recent-searches';
import { useSearchPicks } from './use-search-picks';
import { useStoreSpots } from './use-store-spots';
import type { LoadStores } from './use-stores';
import { useStreetLine } from './use-street-line';
import type { SearchableHotspots } from '../data/search-hotspots';

interface SearchOnMapInputs {
  map: MapLibreMap | null;
  searchable: SearchableHotspots;
  isDrawing: boolean;
  onOpenHotspot?: (hotspotId: string) => void;
  loadAreas?: AreaLoaders;
  loadStores?: LoadStores;
  loadStreets?: StreetLoaders;
}

/**
 * What the studio's search shows on the map, one pick at a time: a pin with its name, an area's
 * outline or a whole street.
 */
export function useSearchOnMap({
  map,
  loadAreas,
  loadStores,
  loadStreets,
  ...picking
}: SearchOnMapInputs) {
  const picks = useSearchPicks({ map, ...picking });
  useStreetLine(map, picks.street);
  const area = useAreaBoundary({ map, onMark: picks.showMark, load: loadAreas });
  const { spots, statusFor } = useStoreSpots(map, picks.showMark, loadStores, loadStreets);

  // A barangay is outlined here as a city is (Figma 65:1704), its dot left out.
  const areas: AreaSource = {
    ...area.areas,
    onPick: (picked) => {
      area.areas.onPick(picked);
      if (picked.kind !== 'barangay') return;
      picks.dropMark();
      area.show(picked);
    },
  };

  const hideBoundary = () => {
    if (area.boundary) area.control.onHide();
  };

  return {
    area,
    spots,
    statusFor,
    picked: picks.picked,
    mark: picks.mark,
    handlers: {
      // An outline stays only while it is what was picked: the next area takes its place itself.
      onPickRow: (row: SearchRow) => {
        if (row.type !== 'area') hideBoundary();
        picks.pickRow(row, areas, spots);
      },
      onPickRecent: (recent: RecentSearch) => {
        if (recent.target.type !== 'area') hideBoundary();
        picks.pickRecent(recent, areas);
      },
      onRestart: picks.forget,
      onClear: () => {
        picks.forget();
        hideBoundary();
      },
    },
  };
}
