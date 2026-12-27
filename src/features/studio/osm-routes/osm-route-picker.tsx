import type { MapLibreMap } from 'maplibre-gl';
import { useRef } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { OsmCredit } from './osm-credit';
import { OsmRouteCard } from './osm-route-card';
import { MODE_LABELS } from './osm-route-modes';
import { OsmRoutePreview } from './osm-route-preview';
import type { OsmRoute, OsmRouteSummary } from './osm-route-schema';
import { gapsText, osmRouteName } from './osm-route-words';
import { osmRoutesNear, searchOsmRoutes } from './search-osm-routes';
import type { RouteLine } from './seed-points';
import { StartPickerField } from './start-picker-field';
import { startPickerLine } from './start-picker-line';
import { StartPickerNear } from './start-picker-near';
import { StartPickerResults, type StartPickerRow } from './start-picker-results';
import { StartPickerSheet } from './start-picker-sheet';
import { useOsmRouteIndexQuery } from './use-osm-route-index-query';
import { useStartPicker } from './use-start-picker';

const WORDS = {
  reading: 'Reading the OSM routes…',
  failed: 'The OSM routes didn’t load.',
  ask: 'Type a route’s ref or name, or look near the map’s centre.',
  none: 'No OSM route matches',
  noneDetail: 'Try another ref or name, or look near the map’s centre.',
};

const rowOf = (route: OsmRouteSummary): StartPickerRow => ({
  id: String(route.id),
  kind: route.kind,
  name: osmRouteName(route),
  detail: [MODE_LABELS[route.kind], route.ref, route.gapCount > 0 && gapsText(route.gapCount)]
    .filter(Boolean)
    .join(' · '),
});

interface OsmRoutePickerProps {
  /** Shows the line of the route pointed at or chosen; null before it loads. */
  map: MapLibreMap | null;
  /** Where "near the map" looks: the map's centre, read when pressed. */
  mapCentre: () => LngLat | null;
  onStart: (route: OsmRoute, part: RouteLine) => void;
  onClose: () => void;
}

/**
 * The picker for "Start from OSM route" (Figma 72:531): a search by ref, name or relation id, or
 * the routes near the map's centre; then the chosen route's card. The one pointed at or chosen
 * shows its line on the map before anything is drawn.
 */
export function OsmRoutePicker({ map, mapCentre, onStart, onClose }: OsmRoutePickerProps) {
  const index = useOsmRouteIndexQuery({ isEnabled: true });
  const sheetRef = useRef<HTMLDivElement>(null);
  const picker = useStartPicker<OsmRouteSummary>(map, sheetRef);
  const { query, near, chosen } = picker;

  const routes = index.data?.routes ?? [];
  const results = query.trim() !== '' ? searchOsmRoutes(query, routes) : (near ?? []);
  const byId = (id: string | null) => results.find((route) => String(route.id) === id);
  const pointed = byId(picker.pointed);
  const handleNear = () => {
    const centre = mapCentre();
    if (centre) picker.showNear(osmRoutesNear(centre, routes));
  };

  const smallLine = startPickerLine({
    words: WORDS,
    status: index.status,
    query,
    isAsked: picker.isAsked,
    found: results.length,
    chosen: chosen && osmRouteName(chosen),
  });

  return (
    <>
      <StartPickerSheet
        title="Start from an OSM route"
        smallLine={smallLine}
        backLabel={chosen ? 'Back to the list' : 'Close'}
        onBack={chosen ? picker.unchoose : onClose}
        ref={sheetRef}
        height={picker.height}
      >
        {chosen ? (
          <OsmRouteCard summary={chosen} onStart={onStart} onBack={picker.unchoose} />
        ) : (
          <>
            <StartPickerField
              takesFocus={picker.returnTo === null}
              label="Ref, name or relation id"
              placeholder="T436, Philcoa, r10183711"
              value={query}
              onChange={picker.setQuery}
            />
            <StartPickerNear isDisabled={!index.data} onPress={handleNear} />
            <StartPickerResults
              label="OSM routes"
              words={WORDS}
              status={index.status}
              isAsked={picker.isAsked}
              rows={results.map(rowOf)}
              returnTo={picker.returnTo}
              onRetry={() => void index.refetch()}
              onChoose={(id) => {
                const route = byId(id);
                if (route) picker.choose(id, route, route.coarse);
              }}
              onPoint={picker.setPointed}
            />
          </>
        )}
        {index.data && <OsmCredit extractAt={index.data.extractAt} size="panel" />}
      </StartPickerSheet>
      {map && chosen && <OsmRoutePreview map={map} summary={chosen} />}
      {map && pointed && <OsmRoutePreview map={map} summary={pointed} isCoarse />}
    </>
  );
}
