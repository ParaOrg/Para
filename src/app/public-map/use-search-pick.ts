import { useRef, useState, type RefObject } from 'react';

import type { SearchRow } from '@/features/routes/search/search-rows';
import type { LngLat } from '@/shared/utils/geo';

/** A place picked in search, and its name as its row said it: what the place card is of. */
export interface PickedPlace {
  row: SearchRow;
  name: string;
}

/** The place picked in search, its card open while there is one (useSearchPick). */
export interface SearchPick {
  picked: PickedPlace | null;
  open: (place: PickedPlace) => void;
  /**
   * Go here open over the place's card: where the commuter was as it was pressed, which it plans
   * from; null with it closed.
   */
  goHereFrom: LngLat | null;
  /** `onClose` puts back what opening it moved: the place's card is found at the height it had. */
  openGoHere: (from: LngLat, onClose: () => void) => void;
  /** Go here closed: the place's card again, as it was left. */
  closeGoHere: () => void;
  /** A way in Go here opened its trip, over the list, which waits behind it. */
  isTripOver: boolean;
  setIsTripOver: (isOver: boolean) => void;
  /** The card let go, the map left as it is: another card opens, or the empty map is tapped. */
  letGo: () => void;
  /** ✕, Escape or Back: the card closed and the results it was picked from shown again. */
  back: (isFromKeyboard?: boolean) => void;
  /** How the results are shown again: the search's own (SearchResultsPart), once it is fetched. */
  showResultsRef: RefObject<((isFromKeyboard: boolean) => void) | null>;
}

/**
 * What a pick in search that is not a route opens: the one place card, for a hintuan, a landmark,
 * an area or a street alike, and Go here over it. Held by the page, whose own cards stand aside
 * for it (usePublicRouteCards); drawn by the fetched search (SearchPlaceCard).
 */
export function useSearchPick(): SearchPick {
  const [picked, setPicked] = useState<PickedPlace | null>(null);
  const [goHere, setGoHere] = useState<{ from: LngLat; onClose: () => void } | null>(null);
  const [isTripOver, setIsTripOver] = useState(false);
  const showResultsRef = useRef<((isFromKeyboard: boolean) => void) | null>(null);
  const show = (place: PickedPlace | null) => {
    setPicked(place);
    setGoHere(null);
    setIsTripOver(false);
  };
  return {
    picked,
    open: show,
    goHereFrom: goHere?.from ?? null,
    openGoHere: (from, onClose) => setGoHere({ from, onClose }),
    closeGoHere: () => {
      goHere?.onClose();
      setGoHere(null);
    },
    isTripOver,
    setIsTripOver,
    letGo: () => show(null),
    back: (isFromKeyboard = false) => {
      show(null);
      showResultsRef.current?.(isFromKeyboard);
    },
    showResultsRef,
  };
}
