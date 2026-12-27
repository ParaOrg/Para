import * as z from 'zod/mini';

import { boundSchema } from '@/features/routes/model/hotspot-schema';
import { hotspotLabel } from '@/features/routes/model/hotspots';

import type { BoxLeft } from './boxes-left';
import { publishDraft } from './drafts';
import { checkPlace } from './place-check';
import { placeToCheck, type PlaceBox } from './place-links';
import { parsed, readAll } from './read-all';
import { notifyPlaceChecked } from './review-events';
import type { DraftRow, ReviewResult } from './review-schema';
import { requireSupabase } from './supabase';

// Publishing a hotspot, and then what that changes at its place
// (place-links.ts, ADR 0021): the box itself first, then the others whose
// links differ. What could not be written is told (boxes-left.ts).

/** What a place is read from, in a `stop` row and in a hotspot draft's payload. */
const placeBoxFields = {
  name: z.string(),
  informal: z.nullable(z.string()),
  kind: z.enum(['terminal', 'hintuan']),
  bound: z.optional(z.nullable(boundSchema)),
};
const boxRowSchema = z.object({
  ...placeBoxFields,
  id: z.string(),
  status: z.optional(z.string()),
});
const draftedSchema = z.object({ stop: z.object(placeBoxFields) });

/** Every box's names, kind and bound, those taken down too: a few short columns, not the outlines. */
const readBoxes = async (): Promise<z.infer<typeof boxRowSchema>[]> =>
  parsed(
    boxRowSchema,
    await readAll<unknown>((from, to) =>
      requireSupabase()
        .from('stop')
        .select('id, name, informal, kind, bound, status', { count: 'exact' })
        .order('id')
        .range(from, to),
    ),
    'hotspot',
  );

/** The published box's place looked at, and told. Never throws: the box itself is on the map by now. */
async function checkPlaceOf(
  draft: DraftRow,
  boxes: Awaited<ReturnType<typeof readBoxes>>,
  isAnswerSure: boolean,
): Promise<void> {
  const stop = draftedSchema.safeParse(draft.payload).data?.stop;
  if (!stop) return;
  const id = draft.subject_id;
  const before = boxes.find((box) => box.id === id) ?? null;
  const now: PlaceBox = {
    ...stop,
    id,
    // Left out of the draft, it stays (private.apply_draft).
    bound: stop.bound === undefined ? before?.bound : stop.bound,
  };
  const again = placeToCheck(
    // A publish whose answer was lost may have taken the bound off before `boxes` was read.
    { now, before, mayHaveLostBound: !isAnswerSure && stop.bound !== undefined },
    boxes.filter((box) => box.status !== 'taken_down'),
  );
  if (again.check.length === 0) return;
  const checked = [id, ...again.check];
  try {
    notifyPlaceChecked({ checked, left: await checkPlace(again), isRetry: false });
  } catch (err) {
    console.warn("A published hotspot's place could not be read:", err);
    const unchecked: BoxLeft = { id, name: hotspotLabel(now), why: 'unchecked', again };
    notifyPlaceChecked({ checked, left: [unchecked], isRetry: false });
  }
}

/**
 * A hotspot's draft published, at the revision the editor saw, then its place
 * looked at. The answer is the draft's own: a box that could not follow is
 * told (notifyPlaceChecked), never an error that would read as nothing
 * published. A lost answer, and a draft that is gone, may both be a publish
 * that went through, so the place is looked at then too.
 */
export async function publishHotspotDraft(draft: DraftRow): Promise<ReviewResult> {
  const boxes = await readBoxes();
  let result: ReviewResult;
  try {
    result = await publishDraft(draft.id, draft.revision);
  } catch (err) {
    await checkPlaceOf(draft, boxes, false);
    throw err;
  }
  if (result.code === 'approved' || result.code === 'no_draft')
    await checkPlaceOf(draft, boxes, result.code === 'approved');
  return result;
}

/** Try again: the boxes that were left, and only those, looked at once more, and told. */
export async function retryBoxesLeft(left: readonly BoxLeft[]): Promise<void> {
  const check = [...new Set(left.flatMap((box) => box.again.check))];
  const place = [...new Set(left.flatMap((box) => box.again.place))];
  const checked = [...left.map((box) => box.id), ...check];
  try {
    notifyPlaceChecked({ checked, left: await checkPlace({ check, place }), isRetry: true });
  } catch (err) {
    console.warn('The boxes left could not be read again:', err);
    notifyPlaceChecked({ checked, left, isRetry: true });
  }
}
