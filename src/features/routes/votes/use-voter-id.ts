import { useSyncExternalStore } from 'react';

import { onSessionWrite, readStoredSession } from './browser-vote-deps';
import { isAccountSession, parseStoredSession } from './stored-session';

/** The last text read and the account it named, so each render does not parse it again. */
let last: { text: string | null; voterId: string | null } = { text: null, voterId: null };

function voterIdNow(): string | null {
  const text = readStoredSession();
  if (text !== last.text) {
    const session = parseStoredSession(text);
    last = { text, voterId: isAccountSession(session) ? session.user.id : null };
  }
  return last.voterId;
}

/** Signing in or out on the contributor page in another tab, or this page renewing the session. */
function subscribe(listener: () => void): () => void {
  window.addEventListener('storage', listener);
  const stopWrites = onSessionWrite(listener);
  return () => {
    window.removeEventListener('storage', listener);
    stopWrites();
  };
}

/**
 * The account signed in on this phone's contributor page, by its id, or null: none, or only the
 * phone's anonymous identity. Read from the session that page stores on this origin (ADR 0017).
 */
export function useVoterId(): string | null {
  return useSyncExternalStore(subscribe, voterIdNow, () => null);
}
