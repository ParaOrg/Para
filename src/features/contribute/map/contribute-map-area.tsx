import { useState } from 'react';

import { ErrorBoundary } from '@/shared/ui/error-boundary';

import { ContributeMap, type ContributeMapProps } from './contribute-map';
import { MapUnavailable } from './map-unavailable';

/**
 * The page's map in an error boundary of its own: whatever fails as it draws takes the map away
 * and nothing else. Past here it would reach the page's own, which takes the recorder with it, and
 * a ride with it. Try again makes a new map, which draws the recording whole.
 */
export function ContributeMapArea(props: ContributeMapProps) {
  const [tries, setTries] = useState(0);
  return (
    <ErrorBoundary
      key={tries}
      fallback={<MapUnavailable mark={props.mark} onTryAgain={() => setTries(tries + 1)} />}
    >
      <ContributeMap {...props} />
    </ErrorBoundary>
  );
}
