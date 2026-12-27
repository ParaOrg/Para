import type { GeoJSONSource, MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';
import { areTapsHeld } from '@/features/routes/map/held-taps';
import { firstLayerOfType } from '@/features/routes/map/layers';
import { roadWidth } from '@/features/routes/map/line-style';

import { draftLinesData } from './draft-lines-data';
import type { DraftRow } from '../data/review-schema';

const SRC = 'studio-draft-lines';
const LINE = 'studio-draft-lines-line';
/** The drafts' lines as a tap finds them: a page's empty-map tap leaves them to DraftLines. */
export const DRAFT_LINES_HIT = 'studio-draft-lines-hit';
const HIT = DRAFT_LINES_HIT;

/** Dash and gap, in line widths: what tells a draft from a saved route without colour. */
const DRAFT_DASH = [2, 2];

interface DraftLinesProps {
  map: MapLibreMap | null;
  drafts: DraftRow[];
  /** The draft that is open, by its id: its line in the chosen route's colour. */
  chosenId: string | null;
  /** The draft tapped, and the direction whose line was tapped when the draft names it. */
  onReview: (id: string, directionId?: string) => void;
}

/**
 * The drafts' drawn ways on the map, in the saved routes' colour and width but
 * dashed, the open one's darker. A tap on one hands its draft, and the direction tapped, to `onReview`.
 */
export function DraftLines({ map, drafts, chosenId, onReview }: DraftLinesProps) {
  useEffect(() => {
    if (!map) return;
    // Under the basemap's labels, as the saved routes are.
    const before = firstLayerOfType(map, 'symbol');
    map.addSource(SRC, { type: 'geojson', data: draftLinesData([]) });
    map.addLayer(
      {
        id: LINE,
        type: 'line',
        source: SRC,
        paint: {
          'line-color': MAP_COLOURS['Map/RouteLine/surface-default'],
          'line-width': roadWidth(0),
          'line-dasharray': DRAFT_DASH,
        },
      },
      before,
    );
    map.addLayer(
      {
        id: HIT,
        type: 'line',
        source: SRC,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': MAP_PAINT['Paint/hit'],
          'line-width': roadWidth(14),
          'line-opacity': 0,
        },
      },
      before,
    );
    return () => {
      for (const id of [HIT, LINE]) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(SRC)) map.removeSource(SRC);
    };
  }, [map]);

  useEffect(() => {
    map?.getSource<GeoJSONSource>(SRC)?.setData(draftLinesData(drafts));
  }, [map, drafts]);

  useEffect(() => {
    if (!map?.getLayer(LINE)) return;
    map.setPaintProperty(LINE, 'line-color', [
      'case',
      ['==', ['get', 'draftId'], chosenId ?? ''],
      MAP_COLOURS['Map/RouteLine/surface-selected'],
      MAP_COLOURS['Map/RouteLine/surface-default'],
    ]);
  }, [map, chosenId]);

  useEffect(() => {
    if (!map) return;
    const handleClick = (event: MapLayerMouseEvent) => {
      if (areTapsHeld(map)) return;
      const properties = event.features?.[0]?.properties;
      const draftId: unknown = properties?.draftId;
      const directionId: unknown = properties?.directionId;
      if (typeof draftId === 'string')
        onReview(draftId, typeof directionId === 'string' ? directionId : undefined);
    };
    const handleEnter = () => {
      if (areTapsHeld(map)) return;
      map.getCanvas().style.cursor = 'pointer';
    };
    const handleLeave = () => {
      map.getCanvas().style.cursor = '';
    };
    map.on('click', HIT, handleClick);
    map.on('mouseenter', HIT, handleEnter);
    map.on('mouseleave', HIT, handleLeave);
    return () => {
      map.off('click', HIT, handleClick);
      map.off('mouseenter', HIT, handleEnter);
      map.off('mouseleave', HIT, handleLeave);
    };
  }, [map, onReview]);

  return null;
}
