import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import { MapView } from '@/features/routes/map/map-view';

import { BASEMAP_REQUESTS, MAKE_STYLE } from '../map/basemap-options';
import { useLateDressings } from '../map/late-dressings';
import type { RecordingTrail } from '../map/recording-trail';
import { trailBounds } from '../map/trail-picture-frame';
import { useRecordingTrail } from '../map/use-recording-trail';

/** Room round the trail: for the pins at its ends, and over it for a flag, which stands up from it. */
const FRAME_PADDING = { top: 52, bottom: 24, left: 32, right: 32 };
/** Closer than this a short walk's line would fill the map, with nothing round it to know it by. */
const CLOSEST_ZOOM = 16;

interface SaveMapProps {
  trail: RecordingTrail;
}

/**
 * The whole ride on its own small map (3a, 5449:7739): its line, its ends and its flags. A picture,
 * not a map to work in: a finger on it scrolls the form. Its credits stay behind their ⓘ.
 */
export function SaveMap({ trail }: SaveMapProps) {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  useRecordingTrail(map, trail);
  useLateDressings(map, map !== null);

  const handleReady = (made: MapLibreMap) => {
    for (const gesture of [
      made.dragPan,
      made.scrollZoom,
      made.boxZoom,
      made.doubleClickZoom,
      made.touchZoomRotate,
      made.dragRotate,
      made.touchPitch,
      made.keyboard,
    ]) {
      gesture.disable();
    }
    // With its keys off, the canvas would be a Tab stop that does nothing.
    made.getCanvas().tabIndex = -1;
    const bounds = trailBounds(trail);
    if (bounds) {
      made.fitBounds(bounds, {
        padding: FRAME_PADDING,
        maxZoom: CLOSEST_ZOOM,
        animate: false,
      });
    } else if (trail.startAt) {
      made.jumpTo({ center: [...trail.startAt], zoom: CLOSEST_ZOOM });
    }
    setMap(made);
  };

  return (
    <MapView
      onReady={handleReady}
      isExposed={false}
      zoomButtons={false}
      hasTerminalMarkers={false}
      hasMapStyleButton={false}
      foldCredits
      makeStyle={MAKE_STYLE}
      labelsPlace="contribute"
      transformRequest={BASEMAP_REQUESTS}
    />
  );
}
