import type { EarlierChoice } from '../consent/use-earlier-choice';

/** Where a saved recording's upload stands. */
export type UploadStatus =
  | { state: 'waiting' }
  /** Waiting for the check that a person is uploading, before this phone's first upload. */
  | { state: 'checking' }
  | { state: 'uploading' }
  | { state: 'uploaded'; at: number; by: string }
  /** `message` is the whole sentence; `brief` is its reason alone, for History, whose layout says the rest. */
  | { state: 'failed'; message: string; brief: string; willRetry: boolean }
  | { state: 'removed'; byEditor?: boolean }
  /** Not sent on its own: made before the current consent text, and the person kept it on the phone. */
  | { state: 'held' }
  | { state: 'unavailable' };

/** A failure the page does not try again by itself: only the contributor can do something about it. */
export const needsContributor = (status: UploadStatus): boolean =>
  status.state === 'failed' && !status.willRetry;

/** What lets a recording go: an account that agreed, and for earlier recordings the person's answer. */
export interface UploadGate {
  /** An account is signed in, and the session check has said so. */
  isSignedIn: boolean;
  /** That account has agreed to the terms in force. */
  hasAgreed: boolean;
  earlier: EarlierChoice | null;
}
