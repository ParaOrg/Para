import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo, useState } from 'react';

import type { Hotspot } from '@/features/routes/model/hotspots';

import { SignboardMark } from './signboard-mark';
import { boardsByPlace, type PlaceBoards } from './signboard-places';
import type { Signboard } from '../data/signboard-library-read';

interface LibraryMarksProps {
  map: MapLibreMap;
  signboards: readonly Signboard[];
  hotspots: readonly Hotspot[];
}

/** A board's card and its disc on the screen, in px, with a little air round it. */
const MARK = { width: 124, height: 80 };

/** The places whose boards fit on the screen without standing over one before them. */
function clearPlaces(map: MapLibreMap, places: readonly PlaceBoards[]): PlaceBoards[] {
  const kept: { place: PlaceBoards; x: number; y: number }[] = [];
  for (const place of places) {
    const { x, y } = map.project(place.hotspot.point.coordinates);
    const isClear = kept.every(
      (other) => Math.abs(other.x - x) > MARK.width || Math.abs(other.y - y) > MARK.height,
    );
    if (isClear) kept.push({ place, x, y });
  }
  return kept.map(({ place }) => place);
}

/** The library's boards at their places on the map, those that would cover another left out. */
export function LibraryMarks({ map, signboards, hotspots }: LibraryMarksProps) {
  const places = useMemo(() => boardsByPlace(signboards, hotspots), [signboards, hotspots]);
  const [shown, setShown] = useState(() => clearPlaces(map, places));
  useEffect(() => {
    const update = () => setShown(clearPlaces(map, places));
    update();
    map.on('zoomend', update);
    return () => {
      map.off('zoomend', update);
    };
  }, [map, places]);
  return shown.map(({ key, hotspot, signboards: [first, ...others] }) => (
    <SignboardMark
      key={key}
      map={map}
      hotspot={hotspot}
      src={first.src}
      look="library"
      more={others.length}
    />
  ));
}
