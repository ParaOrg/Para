import type { VoteDeps } from './vote-deps';
import { VOTER_SESSION_KEY } from '../model/voter-session-schema';

/**
 * The browser's side of a vote (VoteDeps): this origin's Worker, the contributor page's stored
 * session and the lock its client takes on it.
 */

/** supabase-js names its lock after the storage key: `lock:` and the key (GoTrueClient). */
const SESSION_LOCK = `lock:${VOTER_SESSION_KEY}`;
/** Longer than a renewal takes (the Worker waits 8 s for Supabase Auth), short of a hang. */
const LOCK_WAIT_MS = 15_000;

const sessionWrites = new Set<() => void>();

/** Told when this page stores a renewed session: `storage` events tell other tabs only. */
export function onSessionWrite(listener: () => void): () => void {
  sessionWrites.add(listener);
  return () => void sessionWrites.delete(listener);
}

/** The stored session's text, or null where storage is blocked (private mode, a policy). */
export function readStoredSession(): string | null {
  try {
    return localStorage.getItem(VOTER_SESSION_KEY);
  } catch {
    return null;
  }
}

export const browserVoteDeps: VoteDeps = {
  fetch: (path, init) => fetch(path, init),
  readSession: readStoredSession,
  writeSession: (text) => {
    localStorage.setItem(VOTER_SESSION_KEY, text);
    for (const listener of sessionWrites) listener();
  },
  // A browser without Web Locks has no client lock to share either: the renewal runs as it is.
  withSessionLock: (task) =>
    'locks' in navigator
      ? navigator.locks.request(
          SESSION_LOCK,
          { mode: 'exclusive', signal: AbortSignal.timeout(LOCK_WAIT_MS) },
          task,
        )
      : task(),
  now: () => Date.now(),
  isOnline: () => navigator.onLine,
};
