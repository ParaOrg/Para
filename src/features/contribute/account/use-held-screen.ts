import { useIsMutating, type MutationKey } from '@tanstack/react-query';
import { useEffect } from 'react';

import type { HashView } from '../navigation/hash-view';
import { SCREENS } from '../navigation/screen-routes';
import { useScreenView } from '../navigation/use-screen-view';

/**
 * A screen inside Account settings, held up while its request (`mutationKey`) is on its way,
 * whatever the hash does (the phone's Back, the browser's): the answer, a failure above all, is
 * always seen where it was asked for.
 */
export function useHeldScreen(
  name: 'agreement' | 'deleteAccount',
  mutationKey: MutationKey,
): HashView {
  const screen = useScreenView(name);
  const settings = useScreenView('accountSettings');
  const isHeld = useIsMutating({ mutationKey }) > 0;
  const isLeft = isHeld && !screen.isOpen;
  const putBack = settings.replaceWith;
  const { hash } = SCREENS[name];
  useEffect(() => {
    // Back from it lands on Account settings: the URL is put back as the screen still shows.
    if (isLeft) putBack(hash);
  }, [isLeft, putBack, hash]);
  return { ...screen, isOpen: screen.isOpen || isHeld };
}
