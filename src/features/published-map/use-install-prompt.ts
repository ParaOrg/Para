import { useState } from 'react';

import { installApp, useInstallOffer } from './install-offer';

/**
 * The install prompt, on an Android phone that has not installed Para, once `isReady`: the map
 * drawn, streets and routes, so it never covers the map while it loads.
 * "Later" hides it until the next visit.
 */
export function useInstallPrompt(isReady: boolean) {
  const canInstall = useInstallOffer();
  const [isPostponed, setIsPostponed] = useState(false);
  return {
    shouldShow: canInstall && !isPostponed && isReady,
    install: () => void installApp(),
    postpone: () => setIsPostponed(true),
  };
}
