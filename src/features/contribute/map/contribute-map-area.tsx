import { useState } from 'react';

import { ErrorBoundary } from '@/shared/ui/error-boundary';

import type { ContributeMapProps } from './contribute-map';
import { MapMark } from './map-mark';
import { MapUnavailable } from './map-unavailable';
import { useMapCode, type LoadLocator } from './use-map-code';

interface ContributeMapAreaProps extends Omit<ContributeMapProps, 'locator'> {
  /** The map may be fetched: the page's first screen is up. */
  isWanted: boolean;
  /** The shell's locator, fetched with the map. A stable reference. */
  loadLocator?: LoadLocator;
}

/** The map once its code is here; until then the page's own gray shows, with Flag a stop on it. */
function MapOnceLoaded({ isWanted, loadLocator, ...props }: ContributeMapAreaProps) {
  const code = useMapCode(isWanted, loadLocator);
  if (!code) return <MapMark mark={props.mark} />;
  return <code.ContributeMap {...props} locator={code.locator} />;
}

/**
 * The page's map in an error boundary of its own: whatever fails as it is fetched or draws takes the
 * map away and nothing else. Past here it would reach the page's own, which takes the recorder with
 * it, and a ride with it. Try again makes a new map, which draws the recording whole.
 */
export function ContributeMapArea(props: ContributeMapAreaProps) {
  const [tries, setTries] = useState(0);
  return (
    <ErrorBoundary
      key={tries}
      fallback={<MapUnavailable mark={props.mark} onTryAgain={() => setTries(tries + 1)} />}
    >
      <MapOnceLoaded {...props} />
    </ErrorBoundary>
  );
}
