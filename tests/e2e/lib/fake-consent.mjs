// The consent part of the contributor page's stand-in database (fake-contributions.mjs): an
// account's record, read as the page reads it, give_consent, set_consent_choices, withdraw_consent
// and delete_my_rides, answering as migration contributor_consent does. Every account a suite puts there has agreed to the text in force
// unless it says otherwise, so a suite about something else opens on Start. One made on the page (sign
// up, or Google on an anonymous phone) was never asked, as in life: consent-step.mjs agrees for it.
//
//   fake.consents.set(id, [])      this account was never asked: the page shows the consent step
//   fake.consents.get(id)          its answers, oldest first, as the table's rows
//   fake.consentsGiven             each give_consent's arguments, in order
//   fake.consentChanges            each other call's [function, arguments], in order
//   fake.next.consentChange = 'offline'   the next of them fails as with no signal, nothing changed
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
  agreed_at: AGREED_AT,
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
  consentChanges: [],
  hasConsentTable: true,
});

const failure = (code, message) => ({
  status: code === 'PGRST205' || code === 'PGRST202' ? 404 : code === '42501' ? 403 : 400,
  body: { code, message, details: null, hint: null },
});

/** Every answer of the account, oldest first. */
const answersOf = (fake, userId) =>
  fake.consents.get(userId) ?? (fake.users.get(userId)?.isNew ? [] : [rowOf(1, userId)]);

/** Whether the account's answer now is a withdrawal: Para then refuses its rides. */
export const hasWithdrawn = (fake, userId) => Boolean(answersOf(fake, userId).at(-1)?.withdrawn_at);

const CHANGES = ['set_consent_choices', 'withdraw_consent', 'delete_my_rides'];

/** What one of CHANGES answers `userId`, done to the stand-in's rows as the migration does it. */
function changeAnswer(fake, name, args, userId) {
  const answers = answersOf(fake, userId);
  const last = answers.at(-1);
  const add = (answer) => {
    const added = rowOf((last?.id ?? 0) + 1, userId, answer);
    fake.consents.set(userId, [...answers, added]);
    return { status: 200, body: added };
  };
  if (name === 'set_consent_choices') {
    if (last?.withdrawn_at) return failure('P0001', 'consent_withdrawn: agree again first');
    if (!last) return failure('P0001', 'no_consent: agree first');
    // One left out, or null, stays as it is.
    const [may_sell, may_train] = [
      args.may_sell ?? last.may_sell,
      args.may_train ?? last.may_train,
    ];
    if (may_sell === last.may_sell && may_train === last.may_train) {
      return { status: 200, body: last };
    }
    return add({ ...last, id: last.id + 1, may_sell, may_train });
  }
  let gone = 0;
  if (name === 'delete_my_rides' || args.delete_rides) {
    for (const [id, row] of fake.rows) if (row.by === userId && fake.rows.delete(id)) gone += 1;
  }
  if (name === 'delete_my_rides') return { status: 200, body: gone };
  if (last?.withdrawn_at) return { status: 200, body: last };
  const never = { consent_version: null, is_adult: null, agreed_at: null };
  return add({
    ...(last ?? never),
    id: (last?.id ?? 0) + 1,
    may_sell: false,
    may_train: false,
    withdrawn_at: new Date().toISOString(),
  });
}

/**
 * The answer to a request about consent, `{ status, body }`, or null when it is about something
 * else; `isOffline` when there is none to give. `userId` is who the request's token says is asking.
 */
export function consentAnswer(fake, request, userId) {
  const url = new URL(request.url());
  const isRead = url.pathname === '/rest/v1/contributor_consent' && request.method() === 'GET';
  const isGive = url.pathname === '/rest/v1/rpc/give_consent' && request.method() === 'POST';
  const change = CHANGES.find((name) => url.pathname === `/rest/v1/rpc/${name}`);
  if (!isRead && !isGive && !change) return null;
  if (!fake.hasConsentTable) {
    return isRead
      ? failure('PGRST205', "Could not find the table 'public.contributor_consent'")
      : failure('PGRST202', `Could not find the function public.${change ?? 'give_consent'}`);
  }
  const answers = answersOf(fake, userId);
  const last = answers.at(-1);
  // Row security: only the asker's own, newest first as the page orders them.
  if (isRead) {
    const isOfWithdrawals = url.searchParams.get('withdrawn_at') === 'not.is.null';
    const row = isOfWithdrawals ? answers.findLast((answer) => answer.withdrawn_at) : last;
    return { status: 200, body: row ? [row] : [] };
  }
  if (!fake.users.get(userId)?.isAccount) return failure('42501', 'not_an_account');
  const args = request.postDataJSON() ?? {};
  if (change) {
    fake.consentChanges.push([change, args]);
    const isOffline = fake.next.consentChange === 'offline';
    delete fake.next.consentChange;
    return isOffline ? { isOffline } : changeAnswer(fake, change, args, userId);
  }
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
    agreed_at: new Date().toISOString(),
  });
  fake.consents.set(userId, [...answers, given]);
  return { status: 200, body: given };
}
