import { hotspotLinkSchema } from '@/features/routes/model/hotspot-schema';
import { hotspotRing, type HotspotLink } from '@/features/routes/model/hotspots';
import { placeBoxes } from '@/features/routes/model/places';

import type { BoxLeft } from './boxes-left';
import { isHeldByAnother } from './draft-guard';
import { claimDraft, discardDraft, publishDraft } from './drafts';
import { hotspotsOfRows, listHotspots, readHotspotRows } from './hotspots-read';
import { withLinesNear } from './lines-near';
import { listDirections } from './live';
import { owedLinks, type OwedLinks, type PlaceCheck } from './place-links';
import { parsed, readAll } from './read-all';
import type { DraftRow } from './review-schema';
import { storedBoxOf, unchangedPayload } from './stored-box';
import { requireSupabase } from './supabase';

// The links of a place's boxes, worked out on the map as it is now and
// published where they differ (place-links.ts, ADR 0021): a draft each, one
// after another. The database writes one box's links a draft, so they are not
// published as one.

const readLinksOf = async (ids: readonly string[]): Promise<HotspotLink[]> =>
  parsed(
    hotspotLinkSchema,
    await readAll<unknown>((from, to) =>
      requireSupabase()
        .from('route_stop')
        .select('route_variant_id, stop_id, stop_sequence', { count: 'exact' })
        .in('stop_id', ids)
        .order('route_variant_id')
        .order('stop_id')
        .range(from, to),
    ),
    'link',
  );

const heldBecause = async (draft: DraftRow): Promise<BoxLeft['why']> =>
  (await isHeldByAnother(draft)) ? 'others-draft' : 'draft';

/**
 * One box's links published, through a draft of the box as it is saved with
 * nothing else changed; null, or why it was left. A box with a draft is never
 * touched: publishing or replacing it would publish or lose unfinished work.
 * A draft made here that could not be published is discarded, or it would keep
 * other editors off the box.
 */
async function publishLinks(
  row: unknown,
  links: OwedLinks['links'],
): Promise<BoxLeft['why'] | null> {
  try {
    const box = storedBoxOf(row);
    const payload = unchangedPayload(box, links);
    const claimed = await claimDraft('hotspot', box.id, false, box.revision, payload);
    if (claimed.code !== 'ok' || !claimed.draft) return 'failed';
    // It has a draft already, which the claim gives back as it is.
    if (claimed.created === false) return await heldBecause(claimed.draft);
    const { id, revision } = claimed.draft;
    const published = await publishDraft(id, revision).catch((err: unknown) => {
      console.warn("The answer to a box's publish was lost:", err);
      return null;
    });
    if (published?.code === 'approved') return null;
    // At the revision it was made with: one an editor has saved over since is theirs, and stays.
    await discardDraft(id, revision);
    return 'failed';
  } catch (err) {
    console.warn("A box's links could not be published:", err);
    return 'failed';
  }
}

/** The links of these boxes put right, and the boxes that could not be; throws when the place cannot be read. */
export async function checkPlace({ check, place }: PlaceCheck): Promise<BoxLeft[]> {
  // The rows first: a box changed after this read answers conflict, and is left, not overwritten.
  const rows = await readHotspotRows(requireSupabase(), place);
  const boxes = hotspotsOfRows(rows);
  const hintuans = boxes.filter((h) => check.includes(h.id) && h.kind === 'hintuan' && h.area);
  if (hintuans.length === 0) return [];
  const [saved, listed, everyHotspot] = await Promise.all([
    readLinksOf(hintuans.map((h) => h.id)),
    listDirections(),
    // The routes' own ends, which the rule asks about; the place's boxes are those just read.
    listHotspots(),
  ]);
  const hotspots = [...boxes, ...everyHotspot.filter((h) => !place.includes(h.id))];
  const directions = await withLinesNear(hintuans.map(hotspotRing), listed);
  const left: BoxLeft[] = [];
  for (const { hotspot, links } of owedLinks(hintuans, hotspots, directions, saved)) {
    const why = await publishLinks(rows[boxes.indexOf(hotspot)], links);
    if (why === null) continue;
    const { id } = hotspot;
    const name = placeBoxes(hotspot, boxes).find(({ box }) => box.id === id)?.label ?? hotspot.name;
    left.push({ id, name, why, again: { check: [id], place } });
  }
  return left;
}
