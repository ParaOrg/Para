/**
 * What a vote's flow needs of the browser (browser-vote-deps.ts), handed in so the flow is checked
 * without one (tests/unit/route-vote-send-test.mjs).
 */
export interface VoteDeps {
  /** Asks the site Worker, on this page's own origin. */
  fetch: (path: string, init: RequestInit) => Promise<Response>;
  /** The contributor page's stored session, as text, or null. */
  readSession: () => string | null;
  /** Stores a renewed session where the contributor page's client reads it. */
  writeSession: (text: string) => void;
  /**
   * Runs `task` holding a lock this page's tabs share, so no two of them renew the session at
   * once. The contributor page's client does not take it (renew-session.ts).
   */
  withSessionLock: <T>(task: () => Promise<T>) => Promise<T>;
  /** Milliseconds since 1970. */
  now: () => number;
  isOnline: () => boolean;
}

/** What a tap on Yes, Maybe or No came to, as the row says it. */
export type VoteResult =
  /** Taken: it counts at the next publish. */
  | 'saved'
  /** No account on this phone, or its sign-in has ended: sign in again. */
  | 'signed_out'
  /** This account, or this address, sent too many: wait a minute. */
  | 'slow_down'
  /** Everyone together sent too many today, or the votes are full: later. */
  | 'busy'
  /** The route is no longer on the map. */
  | 'unknown_route'
  | 'offline'
  /** The Worker or the database did not take it: try again. */
  | 'unavailable';
