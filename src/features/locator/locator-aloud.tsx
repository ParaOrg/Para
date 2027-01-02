import { useState } from 'react';

import type { LocatorMode } from './locator-button';

/** What a change of the button's mode says: where the map now is with the commuter. */
function wordsFor(was: LocatorMode, now: LocatorMode): string {
  if (now === 'LocationOff') return '';
  if (now === 'TrackOwnLocation') return 'Not following you';
  if (now === 'TracksTheMapBasedOnCompassFacing') return 'Map turns with you';
  return was === 'TracksTheMapBasedOnCompassFacing' ? 'North is up' : 'Following you';
}

interface LocatorAloudProps {
  mode: LocatorMode;
}

/**
 * Each change of the LocatorButton said once to a screen reader, the button's own name saying only
 * what the next press does: a press, or the map moved off the commuter.
 */
export function LocatorAloud({ mode }: LocatorAloudProps) {
  const [said, setSaid] = useState({ mode, words: '' });
  if (said.mode !== mode) setSaid({ mode, words: wordsFor(said.mode, mode) });
  return (
    <p role="status" data-testid="where-aloud" className="sr-only">
      {said.words}
    </p>
  );
}
