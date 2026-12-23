import * as z from 'zod/mini';

import { currentSession, sessionOf, type AccountSession } from './account-session';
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

/** The ids of the uploads Para still holds of the session's account. */
export async function uploadsOf({
  client,
  accountId,
  accessToken,
}: AccountSession): Promise<ReadonlySet<string>> {
  const { data, error, status } = await client
    .from('contribution')
    .select('id')
    // Row security shows an editor everyone's.
    .eq('contributor_id', accountId)
    .setHeader('Authorization', `Bearer ${accessToken}`);
  if (error) throw answerError(error, status);
  const rows = z.array(z.object({ id: z.string() })).parse(data);
  return new Set(rows.map((row) => row.id));
}

/** What Para still holds of one account's uploads. */
export interface UploadsThere {
  accountId: string;
  ids: ReadonlySet<string>;
}

/** The uploads of the account signed in that Para still holds, or null with no one signed in. */
export async function uploadsStillThere(): Promise<UploadsThere | null> {
  const session = await currentSession();
  return session && { accountId: session.accountId, ids: await uploadsOf(session) };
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
