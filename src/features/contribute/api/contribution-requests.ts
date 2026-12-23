import * as z from 'zod/mini';

import { callRpc } from './call-rpc';
import type { ContributionPayload } from './contribution-payload-schema';
import { requireClient } from './require-client';
import { answerError } from './upload-contribution';
import { UploadError, signInProblemOf } from './upload-problem';

const saveAnswerSchema = z.enum(['saved', 'already saved']);

/**
 * The phone's identity now, or null when no one is signed in. A session that could not be renewed
 * for want of signal (an expired token, offline) is no answer, not no session: that throws as
 * offline, so a send waits for the signal rather than saying the account is signed out.
 */
export async function currentIdentity(): Promise<string | null> {
  const client = await requireClient();
  const { data, error } = await client.auth.getSession();
  if (error && signInProblemOf(error) === 'offline') {
    throw new UploadError('offline', `The session could not be renewed: ${error.message}`);
  }
  return data.session?.user.id ?? null;
}

/**
 * Sends one recording. Safe to repeat: the database keys it by the id the phone
 * made, so a resend answers 'already saved' and stores nothing twice.
 */
export async function uploadContribution(
  payload: ContributionPayload,
): Promise<'saved' | 'already saved'> {
  const client = await requireClient();
  const result = await callRpc(client, 'save_contribution', { recording: payload });
  if (result.kind === 'failure') throw answerError(result, result.status);
  const answer = saveAnswerSchema.safeParse(result.data);
  if (!answer.success) {
    console.warn('Para gave an unexpected answer to an upload:', result.data);
    throw new UploadError('not-accepting', `Unexpected answer: ${String(result.data)}`);
  }
  return answer.data;
}

/** The ids of this phone's own uploads still in Para; row security answers no one else's. */
export async function uploadsStillThere(): Promise<Set<string>> {
  const client = await requireClient();
  const { data, error, status } = await client.from('contribution').select('id');
  if (error) throw answerError(error, status);
  return new Set(
    z
      .array(z.object({ id: z.string() }))
      .parse(data)
      .map((row) => row.id),
  );
}

/** When `accountId` last withdrew its consent, whatever it answered since, or null for never. */
export async function lastWithdrawal(accountId: string): Promise<number | null> {
  const client = await requireClient();
  const { data, error, status } = await client
    .from('contributor_consent')
    .select('withdrawn_at')
    .eq('contributor_id', accountId)
    .not('withdrawn_at', 'is', null)
    .order('id', { ascending: false })
    .limit(1);
  if (error) throw answerError(error, status);
  const [last] = z.array(z.object({ withdrawn_at: z.string() })).parse(data);
  return last ? Date.parse(last.withdrawn_at) : null;
}
