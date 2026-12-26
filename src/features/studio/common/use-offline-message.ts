import { useSyncExternalStore } from 'react';

import { useMessage, type StudioMessage } from './messages';

const OFFLINE: StudioMessage = {
  tone: 'offline',
  text: 'You’re offline. Keep drawing, and save once you’re back.',
};

function subscribe(onChange: () => void): () => void {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/**
 * Says the device has no connection, for as long as it has none. A drawing goes on without one, and
 * is kept on this device; a save needs it, so nothing here promises to send one later.
 */
export function useOfflineMessage(): void {
  const isOnline = useSyncExternalStore(subscribe, () => navigator.onLine);
  useMessage('offline', isOnline ? null : OFFLINE, isOnline);
}
