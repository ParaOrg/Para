import { useMessage, type StudioMessage } from './messages';
import { useIsOnline } from './use-is-online';

const OFFLINE: StudioMessage = {
  tone: 'offline',
  text: 'You’re offline. Keep drawing, and save once you’re back.',
};

/**
 * Says the device has no connection, for as long as it has none. A drawing goes on without one, and
 * is kept on this device; a save needs it, so nothing here promises to send one later.
 */
export function useOfflineMessage(): void {
  const isOnline = useIsOnline();
  useMessage('offline', isOnline ? null : OFFLINE, isOnline);
}
