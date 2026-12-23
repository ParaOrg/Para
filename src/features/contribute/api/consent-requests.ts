import * as z from 'zod/mini';

import { AccountError } from './account-problem';
import type { AccountSession } from './account-session';
import { callRpc, type RpcArgs, type RpcName, type RpcResult } from './call-rpc';
import type { ConsentChoices } from '../consent/agreement';
import type { ConsentRecord } from '../consent/consent-rules';

const recordRowSchema = z.object({
  id: z.number(),
  contributor_id: z.string(),
  consent_version: z.nullable(z.number()),
  may_sell: z.boolean(),
  may_train: z.boolean(),
  agreed_at: z.nullable(z.string()),
  withdrawn_at: z.nullable(z.string()),
});

type RecordRow = z.infer<typeof recordRowSchema>;

const COLUMNS = 'id, contributor_id, consent_version, may_sell, may_train, agreed_at, withdrawn_at';

const timeOf = (written: string | null): number | null =>
  written === null ? null : Date.parse(written);

const recordOf = (row: RecordRow): ConsentRecord => ({
  id: row.id,
  consentVersion: row.consent_version,
  maySell: row.may_sell,
  mayTrain: row.may_train,
  agreedAt: timeOf(row.agreed_at),
  withdrawnAt: timeOf(row.withdrawn_at),
});

/** No answer, or one the page cannot use: also a database that does not hold consents yet. */
function noRecord(status: number, message: string): AccountError {
  if (status === 0) return new AccountError('offline', message);
  console.warn(`Para did not answer about consent (HTTP ${status}):`, message);
  return new AccountError('not-accepting', message);
}

/** The account's record as one of the functions below left it. Throws AccountError. */
function recordAnswer(result: RpcResult, accountId: string): ConsentRecord {
  if (result.kind === 'failure') throw noRecord(result.status, result.message);
  const row = recordRowSchema.safeParse(result.data);
  if (!row.success || row.data.contributor_id !== accountId) {
    throw noRecord(200, 'The consent record is not in the form expected.');
  }
  return recordOf(row.data);
}

/** Para let this one go for another it was doing on the same rows: nothing changed, ask again. */
const DEADLOCK = '40P01';

/** Asks for a change in the name of the session's account, once more after a deadlock. */
async function callPastDeadlock<TName extends RpcName>(
  { client, accessToken }: AccountSession,
  name: TName,
  args: RpcArgs<TName> | undefined,
  signal: AbortSignal,
): Promise<RpcResult> {
  const ask = () => callRpc(client, name, args, { signal, accessToken });
  const result = await ask();
  return result.kind === 'failure' && result.code === DEADLOCK ? ask() : result;
}

/** The account's answer as Para holds it, or null when it was never asked. Throws AccountError. */
export async function fetchConsentRecord(
  { client, accountId, accessToken }: AccountSession,
  signal: AbortSignal,
): Promise<ConsentRecord | null> {
  const { data, error, status } = await client
    .from('contributor_consent')
    .select(COLUMNS)
    .eq('contributor_id', accountId)
    .order('id', { ascending: false })
    .limit(1)
    .setHeader('Authorization', `Bearer ${accessToken}`)
    .abortSignal(signal);
  if (error) throw noRecord(status, error.message);
  const rows = z.array(recordRowSchema).safeParse(data);
  if (!rows.success) throw noRecord(status, 'The consent record is not in the form expected.');
  const [row] = rows.data;
  return row ? recordOf(row) : null;
}

/**
 * Records that the session's account is 18 or older and agrees to the text `version`. Para answers
 * with the record as it then stands: agreed to already, it takes a no from `choices` but no yes.
 * `isAgain` agrees after a withdrawal. Throws AccountError.
 */
export async function giveConsent(
  { client, accountId, accessToken }: AccountSession,
  version: number,
  choices: ConsentChoices,
  isAgain: boolean,
  signal: AbortSignal,
): Promise<ConsentRecord> {
  const asked = {
    consent_version: version,
    is_adult: true,
    may_sell: choices.maySell,
    may_train: choices.mayTrain,
    agree_again: isAgain,
  };
  const result = await callRpc(client, 'give_consent', asked, { signal, accessToken });
  return recordAnswer(result, accountId);
}

/**
 * Turns the free choices in `change` on or off for an account that has agreed. Para keeps the one
 * left out as it has it. Throws AccountError.
 */
export async function setConsentChoices(
  session: AccountSession,
  { maySell, mayTrain }: Partial<ConsentChoices>,
  signal: AbortSignal,
): Promise<ConsentRecord> {
  const asked = { may_sell: maySell, may_train: mayTrain };
  const result = await callPastDeadlock(session, 'set_consent_choices', asked, signal);
  return recordAnswer(result, session.accountId);
}

/**
 * Withdraws the session's account's consent, and deletes every ride it sent if asked, in one step.
 * Safe to repeat. Throws AccountError.
 */
export async function withdrawConsent(
  session: AccountSession,
  shouldDeleteRides: boolean,
  signal: AbortSignal,
): Promise<ConsentRecord> {
  const asked = { delete_rides: shouldDeleteRides };
  const result = await callPastDeadlock(session, 'withdraw_consent', asked, signal);
  return recordAnswer(result, session.accountId);
}

/** Deletes every ride the session's account sent. Safe to repeat. Throws AccountError. */
export async function deleteMyRides(session: AccountSession, signal: AbortSignal): Promise<void> {
  const result = await callPastDeadlock(session, 'delete_my_rides', undefined, signal);
  if (result.kind === 'failure') throw noRecord(result.status, result.message);
}
