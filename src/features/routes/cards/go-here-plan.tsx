import { Suspense, useEffect, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { FromSearch, type StartSearch } from './from-search';
import { FromToBox } from './from-to-box';
import type { GoHereBodyProps } from './go-here-body';
import { GoHereBody } from './go-here-lazy';
import { STILL_LOADING } from './still-loading';
import { useGoHereEnds, type CommuterEnd } from './use-go-here-ends';
import type { PlanEnd } from '../model/nearest-para-places';

/** The commuter's end of the plan, as the box calls it. */
const YOU = 'Your location';

/** How long the ways may take before the sheet says it is slow: most come sooner, and say nothing. */
const SLOW_AFTER_MS = 2000;

/** Nothing at first, so a quick fetch flashes no words, then that it is still loading. */
function SlowLine() {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return isSlow && STILL_LOADING;
}

export interface GoHerePlanProps extends Pick<GoHereBodyProps, 'page' | 'aloudAt'> {
  place: PlanEnd;
  /** Where the commuter was as "Go here" was pressed; null with location off. */
  from: LngLat | null;
  /** What a start is searched with, where `from` is null. */
  startSearch: StartSearch;
  /** The focus back on the sheet's heading, when what held it goes. */
  onFocusHeading: () => void;
  onClose: () => void;
  /** Whether a start is still to be picked: the sheet stands raised for the search meanwhile. */
  onSearching: (isSearching: boolean) => void;
}
