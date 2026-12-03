import { useEffect, useState } from 'react';

import { STUDIO_ADDRESS_EVENT, studioViewFromSearch, type StudioView } from './studio-view';

/** Which view the address shows (studio-view.ts), kept as Back, Forward and the studio move it. */
export function useStudioView(): StudioView {
  const [view, setView] = useState(() => studioViewFromSearch(window.location.search));

  useEffect(() => {
    const handleAddress = () => setView(studioViewFromSearch(window.location.search));
    window.addEventListener('popstate', handleAddress);
    window.addEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    return () => {
      window.removeEventListener('popstate', handleAddress);
      window.removeEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    };
  }, []);

  return view;
}
