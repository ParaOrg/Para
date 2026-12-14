import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import { useNeedRefresh } from '@/features/published-map';

/**
 * On the page's root while the update card is up: a toast sits 12 under the card's folded 76
 * (`--toast-top`, ToastHost), and the map view pill drops as far (`--update-drop`, MapViewCorner).
 */
export const UNDER_UPDATE =
  '[--toast-top:calc(env(safe-area-inset-top)+--spacing(28))] [--update-drop:5.5rem]';

interface UpdateOffer {
  /** A new version waiting, and not put off: the update card is up. */
  isShown: boolean;
  /** Later: the card goes for this visit, and the focus goes to the map it uncovers. */
  putOff: () => void;
}

/** The update card's offer: shown while a version waits, until Later. */
export function useUpdateOffer(map: MapLibreMap | null): UpdateOffer {
  const [isPutOff, setIsPutOff] = useState(false);
  const isShown = useNeedRefresh() && !isPutOff;
  const putOff = () => {
    setIsPutOff(true);
    map?.getCanvas().focus();
  };
  return { isShown, putOff };
}
