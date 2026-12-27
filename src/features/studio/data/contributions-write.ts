import * as z from 'zod/mini';

import { answered, NOT_ANSWERED } from './answer-limit';
import { requireSupabase } from './supabase';

/** What is said of a change Para never answered. */
const unsure = (what: string) => `Para did not answer in time, so ${what}. Check, then try again.`;

/** A note as the database keeps it. */
export const noteAsKept = (note: string): string => note.trim().slice(0, 500);

/**
 * Deletes an upload from Para, with its points and hintos. The contributor's
 * phone keeps its own copy. Throws when nothing was deleted: the upload was
 * already gone, or this account may not delete recordings.
 */
export async function deleteContribution(id: string): Promise<void> {
  const { data, error } = await answered(
    (signal) =>
      requireSupabase().from('contribution').delete().eq('id', id).select('id').abortSignal(signal),
    unsure('the recording may still have been deleted'),
  );
  if (error) throw new Error(`The recording was not deleted: ${error.message}`);
  if (z.array(z.object({ id: z.string() })).parse(data).length === 0) {
    throw new Error(
      'Nothing was deleted: it is already gone, or this account may not delete recordings.',
    );
  }
}

const changedSchema = z.array(z.object({ id: z.string() }));

/**
 * Hides an upload from the studio's default view, with an optional note. The
 * server stamps who hid it and when; Show again undoes it. Nothing is deleted.
 */
export async function hideContribution(id: string, note: string): Promise<void> {
  const { data, error } = await answered(
    (signal) =>
      requireSupabase()
        .from('contribution')
        .update({ hidden_at: new Date().toISOString(), hidden_note: noteAsKept(note) || null })
        .eq('id', id)
        .select('id')
        .abortSignal(signal),
    unsure('the recording may still have been hidden'),
  );
  if (error) throw new Error(`The recording was not hidden: ${error.message}`);
  if (changedSchema.parse(data).length === 0) {
    throw new Error('Nothing was hidden: it is gone, or this account may not hide recordings.');
  }
}

/** Shows a hidden upload again; who hid it, when and why are cleared. */
export async function showContribution(id: string): Promise<void> {
  const { data, error } = await answered(
    (signal) =>
      requireSupabase()
        .from('contribution')
        .update({ hidden_at: null })
        .eq('id', id)
        .select('id')
        .abortSignal(signal),
    unsure('the recording may still be shown again'),
  );
  if (error) throw new Error(`The recording was not shown again: ${error.message}`);
  if (changedSchema.parse(data).length === 0) {
    throw new Error('Nothing changed: it is gone, or this account may not show recordings again.');
  }
}

export interface ContributionUse {
  contributionId: string;
  kind: 'direction' | 'hintuan';
  /** The direction's or the hintuan's id. */
  subjectId: string;
}

/** An upload whose use was refused: withdrawn, or deleted. */
export class RecordingGoneError extends Error {}

/**
 * Records which uploads a direction or a hintuan came from. A pair already
 * recorded is left as it is, so a retried save adds nothing twice.
 */
export async function recordContributionUses(uses: readonly ContributionUse[]): Promise<void> {
  if (uses.length === 0) return;
  const { error } = await answered(
    (signal) =>
      requireSupabase()
        .from('contribution_use')
        .upsert(
          uses.map((u) => ({
            contribution_id: u.contributionId,
            kind: u.kind,
            subject_id: u.subjectId,
          })),
          { onConflict: 'contribution_id,kind,subject_id', ignoreDuplicates: true },
        )
        .abortSignal(signal),
    NOT_ANSWERED,
  );
  // Its contributor withdrew their consent, or it was deleted (a foreign key with no row), after
  // the save asked and before this.
  if (error?.message.startsWith('ride_withdrawn') || error?.code === '23503')
    throw new RecordingGoneError();
  if (error) throw new Error(error.message);
}

/** Blocks a phone, with an optional note: the database refuses its next uploads. */
export async function blockContributor(contributorId: string, note: string): Promise<void> {
  const { error } = await answered(
    (signal) =>
      requireSupabase()
        // An empty note is left out: the function's own default is null.
        .rpc('block_contributor', { target: contributorId, note: noteAsKept(note) || undefined })
        .abortSignal(signal),
    unsure('the phone may still have been blocked'),
  );
  if (error) throw new Error(`The phone was not blocked: ${error.message}`);
}

/** Lets a blocked phone upload again; who blocked it, when and why are cleared. */
export async function unblockContributor(contributorId: string): Promise<void> {
  const { error } = await answered(
    (signal) =>
      requireSupabase().rpc('unblock_contributor', { target: contributorId }).abortSignal(signal),
    unsure('the phone may still have been unblocked'),
  );
  if (error) throw new Error(`The phone was not unblocked: ${error.message}`);
}
