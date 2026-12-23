import type { EarlierChoice } from '../consent/use-earlier-choice';

/** Where a saved recording's upload stands. */
export type UploadStatus =
  /** `isAgreementPending`: for its account's agreement, which Para does not hold yet. */
  | { state: 'waiting'; isAgreementPending?: boolean }
  /** Waiting for the check that a person is uploading, before this phone's first upload. */
  | { state: 'checking' }
  | { state: 'uploading' }
  | { state: 'uploaded'; at: number; by: string }
  /** `message` is the whole sentence; `brief` is its reason alone, for History, whose layout says the rest. */
  | { state: 'failed'; message: string; brief: string; willRetry: boolean }
  /** `forGood`: at its person's own word, so it is not offered to be sent again. */
  | { state: 'removed'; byEditor?: boolean; forGood?: boolean; needsConsent?: boolean }
  /**
   * Not sent on its own: made before the second consent text and kept on the phone. `needsConsent`,
   * here and on a removed one: it cannot be sent until its account agrees to the terms in force.
   */
  | { state: 'held'; needsConsent?: boolean }
  | { state: 'unavailable' };

/** What lets a recording go: an account that agreed, and for earlier recordings the person's answer. */
export interface UploadGate {
  /** The account signed in, whose own recordings alone may go; null for none. */
  accountId: string | null;
  /** An account is signed in, and the session check has said so. */
  isSignedIn: boolean;
  /** That account has agreed to the terms in force. */
  hasAgreed: boolean;
  /** Para holds that agreement. Until it does, rides wait for it as they wait for signal. */
  isAgreementRecorded: boolean;
  earlier: EarlierChoice | null;
}
