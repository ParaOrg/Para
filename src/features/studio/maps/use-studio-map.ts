import { useEffect, useState } from 'react';

import { searchWithMap, studioMapFromSearch, type StudioMapName } from './studio-map';
import { STUDIO_ADDRESS_EVENT } from './studio-view';

interface StudioMapState {
  studioMap: StudioMapName;
  chooseStudioMap: (next: StudioMapName) => void;
}

/**
 * Which of the three maps is shown, kept in the address as `?map=` so a
 * reload, a bookmark and the Back button return to it. Choosing a map adds a
 * history entry and changes nothing else on the page.
 */
export function useStudioMap(): StudioMapState {
  const [studioMap, setStudioMap] = useState(() => studioMapFromSearch(window.location.search));

  useEffect(() => {
    // Back and Forward, and a page leaving for a map (goToStudioAddress).
    const handleAddress = () => setStudioMap(studioMapFromSearch(window.location.search));
    window.addEventListener('popstate', handleAddress);
    window.addEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    return () => {
      window.removeEventListener('popstate', handleAddress);
      window.removeEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    };
  }, []);

  const chooseStudioMap = (next: StudioMapName) => {
    if (next === studioMap) return;
    const url = new URL(window.location.href);
    url.search = searchWithMap(url.search, next);
    window.history.pushState(null, '', url);
    setStudioMap(next);
  };

  return { studioMap, chooseStudioMap };
}
