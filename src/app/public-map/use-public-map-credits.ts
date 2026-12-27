import { useCallback, useRef, useState, type RefObject } from 'react';

import { useMapCredits, type MapCredits } from '@/features/routes/map/use-map-credits';

export interface PublicMapCredits extends MapCredits {
  /** The credits are back in MapLibre's corner: their sheet's code, or its way in's, is missing. */
  isInCorner: boolean;
  /** The Map Style card's code could not be fetched. A stable reference. */
  handleStyleCardMissing: () => void;
  /** The map's title: focus goes there from a page a link opened over the map. */
  titleRef: RefObject<HTMLHeadingElement | null>;
}

/**
 * The public map's credits (useMapCredits), whose sheet opens from the Map Style card's last row:
 * with that card's code out of reach too they go back to MapLibre's corner, so the licences'
 * credit is never behind a button that opens nothing.
 */
export function usePublicMapCredits(mapBox: RefObject<HTMLElement | null>): PublicMapCredits {
  const credits = useMapCredits(mapBox);
  const [isStyleCardMissing, setIsStyleCardMissing] = useState(false);
  const handleStyleCardMissing = useCallback(() => setIsStyleCardMissing(true), []);
  const titleRef = useRef<HTMLHeadingElement>(null);
  return {
    ...credits,
    isInCorner: credits.isSheetMissing || isStyleCardMissing,
    handleStyleCardMissing,
    titleRef,
  };
}
