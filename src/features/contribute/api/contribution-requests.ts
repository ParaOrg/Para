import * as z from 'zod/mini';

import { sessionOf, type AccountSession } from './account-session';
import { callRpc } from './call-rpc';
import type { ContributionPayload } from './contribution-payload-schema';
import { answerError } from './upload-contribution';
import { UploadError } from './upload-problem';

const saveAnswerSchema = z.enum(['saved', 'already saved']);

/**
 * Sends one recording as the session's account. Safe to repeat: the database keys it by the id the phone
 * made, so a resend answers 'already saved' and stores nothing twice.
 */
export async function uploadContribution(
  { client, accessToken }: AccountSession,
  payload: ContributionPayload,
): Promise<'saved' | 'already saved'> {
  const result = await callRpc(
    client,
    'save_contribution',
    { recording: payload },
    { accessToken },
  );
  if (result.kind === 'failure') throw answerError(result, result.status);
  const answer = saveAnswerSchema.safeParse(result.data);
  if (!answer.success) {
    console.warn('Para gave an unexpected answer to an upload:', result.data);
    throw new UploadError('not-accepting', `Unexpected answer: ${String(result.data)}`);
  }
  return answer.data;
}

/** How many ids go in one request: they travel in its address, and its answer has a row for each. */
const IDS_PER_REQUEST = 100;

async function heldAmong(
  { client, accountId, accessToken }: AccountSession,
  ids: readonly string[],
): Promise<string[]> {
  const { data, error, status } = await client
    .from('contribution')
    .select('id')
    // Row security shows an editor everyone's.
    .eq('contributor_id', accountId)
    .in('id', ids)
    .setHeader('Authorization', `Bearer ${accessToken}`);
  if (error) throw answerError(error, status);
  const rows = z.array(z.object({ id: z.string() })).parse(data);
  return rows.map((row) => row.id);
}

/**
 * Which of `ids` Para still holds as uploads of the session's account. It asks about these alone,
 * a batch at a time: Para cuts a longer list short without saying so, and a ride past the cut would
 * read as gone. With any batch unanswered it throws, as nothing can be told from the rest.
 */
export async function uploadsOf(
  session: AccountSession,
  ids: readonly string[],
): Promise<ReadonlySet<string>> {
  const batches: (readonly string[])[] = [];
  for (let from = 0; from < ids.length; from += IDS_PER_REQUEST) {
    batches.push(ids.slice(from, from + IDS_PER_REQUEST));
  }
  const held = await Promise.all(batches.map((batch) => heldAmong(session, batch)));
  return new Set(held.flat());
}

/** When `accountId` last withdrew its consent, whatever it answered since, or null for never. */
export async function lastWithdrawal(accountId: string): Promise<number | null> {
  const { client, accessToken } = await sessionOf(accountId);
  const { data, error, status } = await client
    .from('contributor_consent')
    .select('withdrawn_at')
    .eq('contributor_id', accountId)
    .not('withdrawn_at', 'is', null)
    .order('id', { ascending: false })
    .limit(1)
    .setHeader('Authorization', `Bearer ${accessToken}`);
  if (error) throw answerError(error, status);
  const [last] = z.array(z.object({ withdrawn_at: z.string() })).parse(data);
  return last ? Date.parse(last.withdrawn_at) : null;
}
