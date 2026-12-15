import { useSyncExternalStore } from 'react';

import { fetchWhatsNew } from './fetch-whats-new';
import type { ReleaseNotes, WhatsNew } from './whats-new-schema';

/** The releases' notes as the page has them: asked for, read, or not to be had. */
export type WhatsNewState =
  { status: 'loading' } | { status: 'ready'; releases: ReleaseNotes[] } | { status: 'failed' };

/** The notes, read for the screens that show them (createWhatsNewStore). */
export interface WhatsNewStore {
  /** Listens for the notes, and asks for the read the screen needs if none has been asked. */
  subscribe: (listener: () => void, isForWaitingVersion: boolean) => () => void;
  getState: () => WhatsNewState;
  /** Try again, after a failed read: every screen shows the notes on their way again. */
  readAgain: () => void;
}

/**
 * The notes, read once, by the first screen that shows them; after a failure, the next screen to
 * mount asks again. Started from `subscribe`, so no effect fetches. Like the published map's own
 * reads, the public page carries no TanStack Query for one small file.
 *
 * Once a version is waiting the server serves its notes, so a read asked before then (the
 * changelog page, opened earlier in the visit) holds the old ones. The first screen for the
 * waiting version, the update card, has them read again, once. Of two reads, only the one asked
 * last is kept, whichever answers first.
 */
export function createWhatsNewStore(read: () => Promise<WhatsNew>): WhatsNewStore {
  let state: WhatsNewState = { status: 'loading' };
  const listeners = new Set<() => void>();
  /** A version is waiting: learnt from the first screen for it, and so until the page reloads. */
  let isVersionWaiting = false;
  /** The read asked last, on its way or done; null before the first, and after a failed one. */
  let asked: { isForWaitingVersion: boolean } | null = null;

  const set = (next: WhatsNewState) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const ask = () => {
    if (asked && (asked.isForWaitingVersion || !isVersionWaiting)) return;
    const thisRead = { isForWaitingVersion: isVersionWaiting };
    asked = thisRead;
    read().then(
      ({ releases }) => {
        if (asked === thisRead) set({ status: 'ready', releases });
      },
      (error: unknown) => {
        if (asked !== thisRead) return;
        console.warn("What's new could not be read", error);
        asked = null;
        // Notes already read stay on screen; only a screen with none says the read failed.
        if (state.status !== 'ready') set({ status: 'failed' });
      },
    );
  };

  return {
    subscribe: (listener, isForWaitingVersion) => {
      listeners.add(listener);
      if (isForWaitingVersion) isVersionWaiting = true;
      ask();
      return () => listeners.delete(listener);
    },
    getState: () => state,
    readAgain: () => {
      if (state.status !== 'failed') return;
      set({ status: 'loading' });
      ask();
    },
  };
}

const store = createWhatsNewStore(fetchWhatsNew);
const subscribeForPage = (listener: () => void) => store.subscribe(listener, false);
const subscribeForWaitingVersion = (listener: () => void) => store.subscribe(listener, true);

/** Try again, after a failed read: every screen shows the notes on their way again. */
export function readWhatsNewAgain(): void {
  store.readAgain();
}

interface UseWhatsNewOptions {
  /** The screen is for a version waiting (the update card): its notes, read since it began to. */
  isForWaitingVersion?: boolean;
}

/** Every release's notes, newest first, read the first time a screen asks for them. */
export function useWhatsNew({
  isForWaitingVersion = false,
}: UseWhatsNewOptions = {}): WhatsNewState {
  return useSyncExternalStore(
    isForWaitingVersion ? subscribeForWaitingVersion : subscribeForPage,
    store.getState,
    store.getState,
  );
}
