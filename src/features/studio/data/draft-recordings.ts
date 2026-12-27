import * as z from 'zod/mini';

import { answered, NOT_ANSWERED } from './answer-limit';
import { parsed } from './read-all';
import { draftRowSchema, type DraftRow } from './review-schema';
import { requireSupabase } from './supabase';
import type { Tell } from './unavailable-recordings';

/*
 * Which recordings a stored draft was drawn from (`contribution_use`). Only those recorded since the
 * draft was begun are the draft's: an older one is of a line already on the map, which stays though
 * its contributor withdrew (ADR 0004), or of a draft discarded before this one.
 */

/** They could not be read, so whether the draft may be published is not known. */
export class RecordingsUnreadError extends Error {
  constructor(why: string, options?: ErrorOptions) {
    super(
      `Para could not check the recordings this was drawn from (${why}), so it was not published. Try again.`,
      options,
    );
  }
}

const drawnSchema = z.object({
  directions: z.array(z.object({ id: z.string(), shape: z.optional(z.unknown()) })),
});

const drawnDraftSchema = z.pick(draftRowSchema, { kind: true, subject_id: true, payload: true });
type DrawnDraft = z.infer<typeof drawnDraftSchema>;

/** What of a draft may have come from a recording: its directions with a line, or its box. */
export function drawnIn({ kind, subject_id: id, payload }: DrawnDraft): string[] {
  if (kind === 'hotspot') return [id];
  const { data } = drawnSchema.safeParse(payload);
  // One that can't be read is refused by the publish itself.
  return (data?.directions ?? []).filter((d) => (d.shape ?? null) !== null).map((d) => d.id);
}

/** The same of the drafts kept of these routes now: one discarded or published since has none. */
export async function drawnInDraftsOf(routeIds: readonly string[]): Promise<string[]> {
  if (routeIds.length === 0) return [];
  const { data, error } = await answered(
    (signal) =>
      requireSupabase()
        .from('draft')
        .select('kind, subject_id, payload')
        .eq('kind', 'route')
        .in('subject_id', [...new Set(routeIds)])
        .abortSignal(signal),
    NOT_ANSWERED,
  );
  if (error) throw new Error(error.message);
  return parsed(drawnDraftSchema, data, 'draft').flatMap(drawnIn);
}

const useSchema = z.object({ subject_id: z.string(), contribution_id: z.string() });

/**
 * What of a stored draft was drawn from a recording whose contributor withdrew their consent since:
 * the ids of its directions, or its own as a hintuan; none when it may be published. Asked each
 * time, for a withdrawal can come at any moment.
 */
export async function drawnFromWithdrawn(draft: DraftRow, tell: Tell): Promise<string[]> {
  const drawn = drawnIn(draft);
  if (drawn.length === 0) return [];
  const unread = (err: unknown) =>
    new RecordingsUnreadError(err instanceof Error ? err.message : String(err), { cause: err });
  const { data, error } = await answered(
    (signal) =>
      requireSupabase()
        .from('contribution_use')
        .select('subject_id, contribution_id, contribution!inner(consent_withdrawn_at)')
        .in('subject_id', drawn)
        .gte('created_at', draft.created_at)
        .not('contribution.consent_withdrawn_at', 'is', null)
        .abortSignal(signal),
    NOT_ANSWERED,
  ).catch((err: unknown) => {
    throw unread(err);
  });
  if (error) throw unread(new Error(error.message));
  const { data: uses, error: isOdd } = z.array(useSchema).safeParse(data);
  if (isOdd) throw unread(new Error('Para’s answer could not be read'));
  if (uses.length > 0) tell({ refused: uses.map((use) => use.contribution_id) });
  return drawn.filter((id) => uses.some((use) => use.subject_id === id));
}

/**
 * Takes back that these directions, or this hintuan, came from recordings: from `contributionIds`
 * alone, or without them from any. Only what was recorded since the draft was begun, so what a
 * published line came from stays recorded.
 */
export async function forgetDraftUses(
  draft: DraftRow,
  subjectIds: readonly string[],
  contributionIds?: readonly string[],
): Promise<void> {
  if (subjectIds.length === 0) return;
  const { error } = await answered((signal) => {
    const uses = requireSupabase()
      .from('contribution_use')
      .delete()
      .in('subject_id', subjectIds)
      .gte('created_at', draft.created_at);
    return (contributionIds ? uses.in('contribution_id', contributionIds) : uses).abortSignal(
      signal,
    );
  }, NOT_ANSWERED);
  if (error) throw new Error(error.message);
}

/** What a draft speaks for: its directions, those with no line too, or its hintuan. */
function subjectsOf({ kind, subject_id: id, payload }: DraftRow): string[] {
  if (kind === 'hotspot') return [id];
  return (drawnSchema.safeParse(payload).data?.directions ?? []).map((d) => d.id);
}

/** Once a draft is discarded, nothing came of the recordings it alone was drawn from. */
export async function forgetDiscarded(draft: DraftRow): Promise<void> {
  // A direction it had emptied too: its line before may have come from one.
  await forgetDraftUses(draft, subjectsOf(draft));
}
