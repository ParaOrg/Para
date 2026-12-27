import type { MapLibreMap } from 'maplibre-gl';
import { useRef } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { OldParaRouteCard } from './old-para-route-card';
import { oldParaRouteFacts } from './old-para-route-facts';
import { OldParaRoutePreview } from './old-para-route-preview';
import type { OldParaRoute, OldParaRouteSummary } from './old-para-route-schema';
import { oldParaRoutesNear, searchOldParaRoutes } from './search-old-para-routes';
import { useOldParaRouteIndexQuery } from './use-old-para-route-index-query';
import type { RouteLine } from '../osm-routes/seed-points';
import { StartPickerField } from '../osm-routes/start-picker-field';
import { startPickerLine } from '../osm-routes/start-picker-line';
import { StartPickerNear } from '../osm-routes/start-picker-near';
import { StartPickerResults, type StartPickerRow } from '../osm-routes/start-picker-results';
import { StartPickerSheet } from '../osm-routes/start-picker-sheet';
import { useStartPicker } from '../osm-routes/use-start-picker';

const WORDS = {
  reading: 'Reading the old Para routes…',
  failed: 'The old Para routes didn’t load.',
  ask: 'Type a route’s name, a place on it or its Para ID, or look near the map’s centre.',
  none: 'No old Para route matches',
  noneDetail: 'Try another name, place or Para ID.',
};

const rowOf = (route: OldParaRouteSummary): StartPickerRow => ({
  id: route.paraId,
  kind: route.mode,
  name: route.name,
  detail: oldParaRouteFacts(route),
});

/** What the camera shows of a chosen route: its line, or the ends of one with none. */
const placesOf = ({ coarse, start, end }: OldParaRouteSummary): readonly LngLat[] =>
  coarse ?? [start, end].filter((at) => at !== null);

interface OldParaRoutePickerProps {
  /** Shows the line of the route pointed at or chosen; null before it loads. */
  map: MapLibreMap | null;
  /** Where "near the map" looks: the map's centre, read when pressed. */
  mapCentre: () => LngLat | null;
  onStartFromLine: (route: OldParaRoute, part: RouteLine) => void;
  onStartFromEnds: (route: OldParaRouteSummary) => void;
  onClose: () => void;
}

/**
 * The picker for "Start from an old Para route" (Figma 72:1286), as the OSM one: a search by name,
 * a place in it, or Para ID, or the routes with a line near the map's centre; then the chosen
 * route's card. The one pointed at or chosen is on the map before anything is drawn.
 */
export function OldParaRoutePicker({
  map,
  mapCentre,
  onStartFromLine,
  onStartFromEnds,
  onClose,
}: OldParaRoutePickerProps) {
  const index = useOldParaRouteIndexQuery();
  const sheetRef = useRef<HTMLDivElement>(null);
  const picker = useStartPicker<OldParaRouteSummary>(map, sheetRef);
  const { query, near, chosen } = picker;

  const routes = index.data ?? [];
  const results = query.trim() !== '' ? searchOldParaRoutes(query, routes) : (near ?? []);
  const byId = (id: string | null) => results.find((route) => route.paraId === id);
  const pointed = byId(picker.pointed);
  const handleNear = () => {
    const centre = mapCentre();
    if (centre) picker.showNear(oldParaRoutesNear(centre, routes));
  };

  const smallLine = startPickerLine({
    words: WORDS,
    status: index.status,
    query,
    isAsked: picker.isAsked,
    found: results.length,
    chosen: chosen && chosen.name,
  });

  return (
    <>
      <StartPickerSheet
        title="Start from an old Para route"
        smallLine={smallLine}
        backLabel={chosen ? 'Back to the list' : 'Close'}
        onBack={chosen ? picker.unchoose : onClose}
        ref={sheetRef}
        height={picker.height}
      >
        {chosen ? (
          <OldParaRouteCard
            route={chosen}
            onStartFromLine={onStartFromLine}
            onStartFromEnds={onStartFromEnds}
            onBack={picker.unchoose}
          />
        ) : (
          <>
            <StartPickerField
              takesFocus={picker.returnTo === null}
              label="Name, place or Para ID"
              placeholder="UP - Ikot, Cubao, PARA-0123"
              value={query}
              onChange={picker.setQuery}
            />
            <StartPickerNear isDisabled={!index.data} onPress={handleNear} />
            <StartPickerResults
              label="Old Para routes"
              words={WORDS}
              status={index.status}
              isAsked={picker.isAsked}
              rows={results.map(rowOf)}
              returnTo={picker.returnTo}
              onRetry={() => void index.refetch()}
              onChoose={(id) => {
                const route = byId(id);
                if (route) picker.choose(id, route, placesOf(route));
              }}
              onPoint={picker.setPointed}
            />
            {index.data && (
              <p className="text-xs/4 text-para-text-secondary">
                {index.data.length} routes from the old Para app’s community, most never reviewed.
              </p>
            )}
          </>
        )}
      </StartPickerSheet>
      {map && chosen && <OldParaRoutePreview map={map} route={chosen} />}
      {map && pointed && <OldParaRoutePreview map={map} route={pointed} isCoarse />}
    </>
  );
}
