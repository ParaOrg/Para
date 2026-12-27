/**
 * The terms in force: what an account must have agreed to before its rides are sent. A ride keeps
 * the terms its account had agreed to as it started (agreement.ts), and goes with those, so the
 * data shows which rides went under which terms:
 * - 1 and 2: the first consent screens (2 only differs by who is named).
 * - 3: the consent screen as consent-panel.tsx words it.
 * - 4: agreed by having an account; no consent screen shown.
 */
export const CONSENT_VERSION = 4;

/** What an account agrees to by being one: no screen shown, nothing kept on the phone. */
export const ACCOUNT_CONSENT_VERSION = 4;

/** The oldest consent text whose recordings still go without a question: 2 only differs by who is named. */
export const EARLIEST_SENT_VERSION = 2;

/**
 * What a ride with no terms on it goes under, once its account said to send it. Fixed, whatever is
 * in force: later terms were never agreed to for a ride this old.
 */
const UNSTAMPED_SENT_VERSION = 4;

/** Whether an account that agreed to `agreedVersion` has agreed to the terms in force. */
export function hasAgreed(agreedVersion: number, inForce = CONSENT_VERSION): boolean {
  return agreedVersion >= inForce;
}

/** The terms an upload is sent under: those its recording was made under. */
export function sentConsentVersion(recordedVersion: number | undefined): number {
  return recordedVersion ?? UNSTAMPED_SENT_VERSION;
}

/** Whether a recording was made under a text too old to send unasked; one with no stamp was. */
export function isEarlierRecording(consentVersion: number | undefined): boolean {
  return consentVersion === undefined || consentVersion < EARLIEST_SENT_VERSION;
}

/** Whether the earlier-recordings question shows: consent is given, it was not answered, and some are unsent. */
export function shouldAskAboutEarlier(state: {
  hasConsent: boolean;
  hasAnswered: boolean;
  unsentEarlierCount: number;
}): boolean {
  return state.hasConsent && !state.hasAnswered && state.unsentEarlierCount > 0;
}
