import { useSyncExternalStore } from 'react';

import { fetchWhatsNew } from './fetch-whats-new';
import type { ReleaseNotes } from './whats-new-schema';

/** The releases' notes as the page has them: asked for, read, or not to be had. */
export type WhatsNewState =
  { status: 'loading' } | { status: 'ready'; releases: ReleaseNotes[] } | { status: 'failed' };

let state: WhatsNewState = { status: 'loading' };
let isAsked = false;
const listeners = new Set<() => void>();

function set(next: WhatsNewState): void {
  state = next;
  for (const listener of listeners) listener();
}

/**
 * Read once, by the first screen that shows the notes; after a failure, the next screen to mount
 * asks again. Started from `subscribe`, so no effect fetches. Like the published map's own reads,
 * the public page carries no TanStack Query for one small file.
 */
function ask(): void {
  if (isAsked) return;
  isAsked = true;
  fetchWhatsNew().then(
    ({ releases }) => set({ status: 'ready', releases }),
    (error: unknown) => {
      console.warn("What's new could not be read", error);
      isAsked = false;
      set({ status: 'failed' });
    },
  );
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (state.status !== 'ready') ask();
  return () => listeners.delete(listener);
}

/** Try again, after a failed read: every screen shows the notes on their way again. */
export function readWhatsNewAgain(): void {
  if (state.status !== 'failed') return;
  set({ status: 'loading' });
  ask();
}

/** Every release's notes, newest first, read the first time a screen asks for them. */
export function useWhatsNew(): WhatsNewState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}
