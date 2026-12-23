import * as z from 'zod/mini';

import { boundSchema, hotspotLinkSchema } from '@/features/routes/model/hotspot-schema';
import { hotspotRing, type HotspotLink, type HotspotRow } from '@/features/routes/model/hotspots';
import { placeBoxes } from '@/features/routes/model/places';

import { BOXES_UNCHECKED, boxesLeftMessage, type BoxLeft } from './boxes-left';
import { isHeldByAnother } from './draft-guard';
import { claimDraft, draftOf, publishDraft } from './drafts';
import { hotspotPayloadSchema } from './hotspot-draft-state';
import { hotspotsOfRows, readHotspotRows } from './hotspots-read';
import { withLinesNear } from './lines-near';
import { listDirections } from './live';
import { hintuansToCheck, owedLinks, type OwedLinks, type PublishedBox } from './place-links';
import { parsed, readAll } from './read-all';
import { notifyBoxesLeft } from './review-events';
import type { DraftRow, ReviewResult } from './review-schema';
import { storedBoxOf, unchangedPayload } from './stored-box';
import { requireSupabase } from './supabase';

// Publishing a hotspot, and then the other boxes of its place whose links that
// changes (place-links.ts, ADR 0021): a draft each, published one after
// another. The database writes one box's links a draft, so they are not
// published as one; what could not be written is told (boxes-left.ts).

const boxBeforeSchema = z.object({
  name: z.string(),
  informal: z.nullable(z.string()),
  bound: z.optional(z.nullable(boundSchema)),
});

/** The box's names and bound as they are before its draft is published; null when it is not on the map. */
async function boxBefore(id: string): Promise<PublishedBox['before']> {
  const { data, error } = await requireSupabase()
    .from('stop')
    .select('name, informal, bound')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? parsed(boxBeforeSchema, [data], 'hotspot')[0] : null;
}

/** Of these hintuans, those whose links are not what the rule gives, on the map as it is now. */
async function readOwed(
  hintuans: readonly HotspotRow[],
  hotspots: readonly HotspotRow[],
): Promise<OwedLinks[]> {
  const ids = hintuans.map((h) => h.id);
  const [rows, listed] = await Promise.all([
    readAll<unknown>((from, to) =>
      requireSupabase()
        .from('route_stop')
        .select('route_variant_id, stop_id, stop_sequence', { count: 'exact' })
        .in('stop_id', ids)
        .order('route_variant_id')
        .order('stop_id')
        .range(from, to),
    ),
    listDirections(),
  ]);
  const saved: HotspotLink[] = parsed(hotspotLinkSchema, rows, 'link');
  const directions = await withLinesNear(hintuans.map(hotspotRing), listed);
  return owedLinks(hintuans, hotspots, directions, saved);
}

const heldBecause = async (draft: DraftRow): Promise<BoxLeft['why']> =>
  (await isHeldByAnother(draft)) ? 'others-draft' : 'draft';

/**
 * One box's links published, through a draft of the box as it is saved with
 * nothing else changed; null, or why it was left. A box with a draft is never
 * touched: publishing or replacing it would publish or lose unfinished work.
 */
async function publishLinks(
  row: unknown,
  links: OwedLinks['links'],
): Promise<BoxLeft['why'] | null> {
  try {
    const box = storedBoxOf(row);
    const kept = await draftOf('hotspot', box.id);
    if (kept) return await heldBecause(kept);
    const payload = unchangedPayload(box, links);
    const claimed = await claimDraft('hotspot', box.id, false, box.revision, payload);
    if (claimed.code !== 'ok' || !claimed.draft) return 'failed';
    if (claimed.created === false) return await heldBecause(claimed.draft);
    const published = await publishDraft(claimed.draft.id, claimed.draft.revision);
    return published.code === 'approved' ? null : 'failed';
  } catch (err) {
    console.warn("A box's links could not be published:", err);
    return 'failed';
  }
}

/** The other boxes of a published box's place whose links it changed, published; and what to tell of those that were not. */
async function publishPlace(published: PublishedBox): Promise<string | null> {
  // The rows first: a box changed after this read answers conflict, and is left, not overwritten.
  const rows = await readHotspotRows(requireSupabase());
  const hotspots = hotspotsOfRows(rows);
  const hintuans = hintuansToCheck(published, hotspots);
  if (hintuans.length === 0) return null;
  const nameOf = (h: HotspotRow) =>
    placeBoxes(h, hotspots).find(({ box }) => box.id === h.id)?.label ?? h.name;
  let owed: OwedLinks[];
  try {
    owed = await readOwed(hintuans, hotspots);
  } catch (err) {
    console.warn("The links of a place's boxes could not be read:", err);
    return BOXES_UNCHECKED;
  }
  const left: BoxLeft[] = [];
  for (const { hotspot, links } of owed) {
    const why = await publishLinks(rows[hotspots.indexOf(hotspot)], links);
    if (why) left.push({ name: nameOf(hotspot), why });
  }
  return boxesLeftMessage(left);
}

/**
 * A hotspot's draft published, at the revision the editor saw, then the other
 * boxes of its place it changes. The answer is the draft's own: once it is on
 * the map, a box that could not follow is said (notifyBoxesLeft), never an
 * error that would read as nothing published.
 */
export async function publishHotspotDraft(draft: DraftRow): Promise<ReviewResult> {
  const before = draft.is_new ? null : await boxBefore(draft.subject_id);
  const result = await publishDraft(draft.id, draft.revision);
  if (result.code !== 'approved') return result;
  try {
    notifyBoxesLeft(await publishPlace({ id: draft.subject_id, before }));
  } catch (err) {
    console.warn("A published hotspot's place could not be read:", err);
    const drafted = hotspotPayloadSchema.safeParse(draft.payload).data?.stop.bound;
    notifyBoxesLeft(before?.bound || drafted ? BOXES_UNCHECKED : null);
  }
  return result;
}
