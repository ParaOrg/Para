/**
 * The terms in force: what an account must have agreed to before it starts a ride, and before its
 * rides are sent. A ride keeps the terms its account had agreed to as it started (use-agreement.ts),
 * and goes with those, so the data shows which rides went under which terms:
 * - 1 and 2: the first consent screens (2 only differs by who is named).
 * - 3: the screen after them.
 * - 4: agreed by having an account; no consent screen shown.
 * - 5: the consent step (consent-words.ts). The first to ask whether rides may be sold or licensed,
 *   and whether they may train machine learning: no earlier version is a yes to either.
 */
export const CONSENT_VERSION = 5;

/** What an account agrees to by being one: no screen shown, nothing kept on the phone. */
export const ACCOUNT_CONSENT_VERSION = 4;

/** The oldest consent text whose recordings still go without a question: 2 only differs by who is named. */
export const EARLIEST_SENT_VERSION = 2;

/**
 * What a ride with no terms on it goes under, once its account said to send it. Fixed, whatever is
 * in force: later terms were never agreed to for a ride this old.
 */
const UNSTAMPED_SENT_VERSION = 4;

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
