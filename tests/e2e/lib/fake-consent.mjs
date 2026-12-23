// The consent part of the contributor page's stand-in database (fake-contributions.mjs): an
// account's record, read as the page reads it, and give_consent, answering as migration
// contributor_consent does. Every account a suite puts there has agreed to the text in force
// unless it says otherwise, so a suite about something else opens on Start. One made on the page (sign
// up, or Google on an anonymous phone) was never asked, as in life: consent-step.mjs agrees for it.
//
//   fake.consents.set(id, [])      this account was never asked: the page shows the consent step
//   fake.consents.get(id)          its answers, oldest first, as the table's rows
//   fake.consentsGiven             each give_consent's arguments, in order
//   fake.hasConsentTable = false   as before the migration is applied: neither is there

/** The text in force (consent-version.ts). */
export const CONSENT_VERSION = 5;

const AGREED_AT = '2026-12-01T00:00:00+00:00';

const rowOf = (id, contributorId, answer = {}) => ({
  id,
  contributor_id: contributorId,
  consent_version: CONSENT_VERSION,
  is_adult: true,
  may_sell: false,
  may_train: false,
  recorded_at: AGREED_AT,
  withdrawn_at: null,
  ...answer,
});

/** What a phone keeps for an account whose agreement Para holds, as [key, value] of localStorage. */
export const keptConsent = (accountId) => [
  `para.contributor-consent.${CONSENT_VERSION}.${accountId}`,
  JSON.stringify({
    agreedAt: Date.parse(AGREED_AT),
    maySell: false,
    mayTrain: false,
    isRecorded: true,
    afterWithdrawal: null,
  }),
];

/** The stand-in's own state for consent, to spread into `fake`. */
export const consentState = () => ({
  consents: new Map(),
  consentsGiven: [],
  hasConsentTable: true,
});

const failure = (code, message) => ({
  status: code === 'PGRST205' || code === 'PGRST202' ? 404 : code === '42501' ? 403 : 400,
  body: { code, message, details: null, hint: null },
});

/**
 * The answer to a request about consent, `{ status, body }`, or null when it is about something
 * else. `userId` is who the request's token says is asking.
 */
export function consentAnswer(fake, request, userId) {
  const url = new URL(request.url());
  const isRead = url.pathname === '/rest/v1/contributor_consent' && request.method() === 'GET';
  const isGive = url.pathname === '/rest/v1/rpc/give_consent' && request.method() === 'POST';
  if (!isRead && !isGive) return null;
  if (!fake.hasConsentTable) {
    return isRead
      ? failure('PGRST205', "Could not find the table 'public.contributor_consent'")
      : failure('PGRST202', 'Could not find the function public.give_consent');
  }
  const answers =
    fake.consents.get(userId) ?? (fake.users.get(userId)?.isNew ? [] : [rowOf(1, userId)]);
  const last = answers.at(-1);
  // Row security: only the asker's own, newest first as the page orders them.
  if (isRead) return { status: 200, body: last ? [last] : [] };
  if (!fake.users.get(userId)?.isAccount) return failure('42501', 'not_an_account');
  const args = request.postDataJSON();
  fake.consentsGiven.push(args);
  if (args.is_adult !== true) return failure('22023', 'not_adult');
  if (last?.withdrawn_at && !args.agree_again) return failure('P0001', 'consent_withdrawn');
  const isAgreedAlready =
    last && !last.withdrawn_at && last.consent_version >= args.consent_version;
  const given = rowOf((last?.id ?? 0) + 1, userId, {
    consent_version: args.consent_version,
    // Agreed to already, only a no is taken.
    may_sell: args.may_sell && (!isAgreedAlready || last.may_sell),
    may_train: args.may_train && (!isAgreedAlready || last.may_train),
    recorded_at: new Date().toISOString(),
  });
  fake.consents.set(userId, [...answers, given]);
  return { status: 200, body: given };
}
