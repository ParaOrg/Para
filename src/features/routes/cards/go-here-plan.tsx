import { Suspense, useEffect, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { FromSearch } from './from-search';
import { FromToBox } from './from-to-box';
import type { GoHereBodyProps } from './go-here-body';
import { GoHereBody } from './go-here-lazy';
import { STILL_LOADING } from './still-loading';
import type { CommuterEnd, useGoHereEnds } from './use-go-here-ends';
import type { StartLocation } from '../search/start-location';
import type { StartSources } from '../search/use-start-search';

/** The commuter's end of the plan, as the box calls it. */
const YOU = 'Your location';
const YOU_IN_WORDS = 'your location';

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
  /** Its two ends, held by the sheet, so they last while its question stands in this one's place. */
  ends: ReturnType<typeof useGoHereEnds>;
  /** Where the commuter was as this was planned; null with location off: they pick a start. */
  from: LngLat | null;
  /** Where they are as a start to search for: its first row (StartSearchList). */
  location: StartLocation;
  /** What a start is searched in. */
  startSources: StartSources;
  /** The focus back on the sheet's heading, when what held it goes. */
  onFocusHeading: () => void;
  onClose: () => void;
}

/**
 * Go here under its heading: the From/To box (Figma frame 8, 5386:3034), its From the commuter's
 * location or, with location off, a start they search for (FromSearch); and the ways between the
 * two ends (GoHereBody), fetched with the first plan.
 */
export function GoHerePlan(props: GoHerePlanProps) {
  const { ends, from, location, page, startSources, aloudAt, onFocusHeading, onClose } = props;
  const { there, isSwapped, isNearlyThere, start, count, swap, planTo, planFrom } = ends;
  const picked = start && { ...start, isYou: false };
  const here: CommuterEnd | null = from
    ? { name: YOU, inWords: YOU_IN_WORDS, at: from, isYou: true }
    : picked;
  const ways = here && (
    <Suspense fallback={<SlowLine />}>
      <GoHereBody
        key={count}
        plan={{ here, there, isSwapped, isNearlyThere, count }}
        page={page}
        aloudAt={aloudAt}
        onPlanTo={(next) => {
          onFocusHeading();
          planTo(next);
        }}
      />
    </Suspense>
  );
  if (!from) {
    return (
      <FromSearch
        sources={startSources}
        location={location}
        there={there}
        isSwapped={isSwapped}
        start={start}
        aloudAt={aloudAt}
        onSwap={swap}
        onStart={(next) => {
          // Off the field, so a phone's keyboard goes and the ways are in sight.
          onFocusHeading();
          planFrom(next);
        }}
        onClose={onClose}
      >
        {ways}
      </FromSearch>
    );
  }
  return (
    <>
      <FromToBox
        start={isSwapped ? there.name : YOU}
        end={isSwapped ? YOU : there.name}
        onSwap={swap}
      />
      {ways}
    </>
  );
}
