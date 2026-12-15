import { useState } from 'react';

import { useCommuterIdle } from './commuter-idle';
import { installApp, useInstallOffer } from './install-offer';
import { useIsWhatsNewOpen } from './whats-new-address';

/**
 * The install prompt, on an Android phone that has not installed Para, once `isReady` (the map
 * drawn, streets and routes, no card or sheet open) and the commuter has then left the page alone for
 * a moment (useCommuterIdle): never over the map while it loads, and never while someone types,
 * drags a sheet or reads a card. Never over the What's new page either, which covers the map: it
 * waits until the page is closed. "Later" hides it until the next visit.
 */
export function useInstallPrompt(isReady: boolean) {
  const canInstall = useInstallOffer();
  const [isPostponed, setIsPostponed] = useState(false);
  const isWhatsNewOpen = useIsWhatsNewOpen();
  const isWaiting = canInstall && !isPostponed && isReady && !isWhatsNewOpen;
  const isIdle = useCommuterIdle(isWaiting);
  return {
    shouldShow: isWaiting && isIdle,
    install: () => void installApp(),
    postpone: () => setIsPostponed(true),
  };
}
