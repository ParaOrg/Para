import { useEffect, useState } from 'react';

import type { SwitchOption } from './map-switch';
import { searchWithMap, studioMapFromSearch, type StudioMapName } from './studio-map';
import {
  goToStudioAddress,
  osmRoutesAddress,
  STUDIO_ADDRESS_EVENT,
  studioViewFromSearch,
} from './studio-view';

interface StudioMapState {
  studioMap: StudioMapName;
  /** A page covers the map (studio-view.ts): what waits under it takes no keys and no Back. */
  isCovered: boolean;
  /** The map switch's choice: a map, or the OSM routes page over the map shown. */
  chooseStudioMap: (next: SwitchOption) => void;
}

/**
 * Which of the three maps is shown, kept in the address as `?map=` so a reload, a bookmark and
 * the Back button return to it, and whether a page covers it. Choosing a map adds a history entry
 * and changes nothing else on the page; choosing OSM routes opens that page over the map shown,
 * which stays in the address under it.
 */
export function useStudioMap(): StudioMapState {
  const [studioMap, setStudioMap] = useState(() => studioMapFromSearch(window.location.search));
  const [view, setView] = useState(() => studioViewFromSearch(window.location.search));

  useEffect(() => {
    // Back and Forward, and the studio moving itself (goToStudioAddress).
    const handleAddress = () => {
      setStudioMap(studioMapFromSearch(window.location.search));
      setView(studioViewFromSearch(window.location.search));
    };
    window.addEventListener('popstate', handleAddress);
    window.addEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    return () => {
      window.removeEventListener('popstate', handleAddress);
      window.removeEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    };
  }, []);

  const chooseStudioMap = (next: SwitchOption) => {
    if (next === 'osm-routes') {
      goToStudioAddress(osmRoutesAddress(studioMap));
      return;
    }
    if (next === studioMap) return;
    const url = new URL(window.location.href);
    url.search = searchWithMap(url.search, next);
    window.history.pushState(null, '', url);
    setStudioMap(next);
  };

  return { studioMap, isCovered: view !== 'map', chooseStudioMap };
}
