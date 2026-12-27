import * as z from 'zod/mini';

import { hotspotLabel } from '@/features/routes/model/hotspots';
import { directionName } from '@/features/routes/model/route-names';
import { loopName } from '@/features/routes/model/routes';

import { isHeldByAnother } from './draft-guard';
import type { DraftRow } from './review-schema';
import { requireSupabase } from './supabase';

const routeSchema = z.object({
  route: z.object({
    signboard: z.nullable(z.string()),
    via: z.nullable(z.string()),
    head_stop_id: z.nullable(z.string()),
    tail_stop_id: z.nullable(z.string()),
    is_loop: z.boolean(),
  }),
  directions: z.array(z.object({ id: z.string(), reversed: z.boolean() })),
});
const placeSchema = z.object({ name: z.string(), informal: z.nullable(z.string()) });
const placesSchema = z.array(z.extend(placeSchema, { id: z.string() }));
const draftedPlacesSchema = z.array(
  z.object({ subject_id: z.string(), payload: z.object({ stop: placeSchema }) }),
);

/** The names of these places, on the map or only drafted; without those that can't be read. */
async function placeNames(ids: string[]): Promise<Map<string, string>> {
  const [mapped, drafted] = await Promise.all([
    requireSupabase().from('stop').select('id, name, informal').in('id', ids),
    requireSupabase().from('draft').select('subject_id, payload').in('subject_id', ids),
  ]);
  const { data: rows = [] } = placesSchema.safeParse(mapped.data);
  const { data: drafts = [] } = draftedPlacesSchema.safeParse(drafted.data);
  return new Map([
    ...drafts.map((d) => [d.subject_id, hotspotLabel(d.payload.stop)] as const),
    ...rows.map((place) => [place.id, hotspotLabel(place)] as const),
  ]);
}

/** The names of these directions of a route's draft, as its card has them; none where an end is not known. */
async function namesOf(draft: DraftRow, ids: readonly string[]): Promise<string[]> {
  const { data: read } = routeSchema.safeParse(draft.payload);
  if (!read) return [];
  const { route, directions } = read;
  if (route.is_loop) return [loopName(route.signboard, route.via)];
  const { head_stop_id: headId, tail_stop_id: tailId } = route;
  if (headId === null || tailId === null) return [];
  const places = await placeNames([headId, tailId]);
  const head = places.get(headId);
  const tail = places.get(tailId);
  if (!head || !tail) return [];
  return directions
    .filter((d) => ids.includes(d.id))
    .map((d) => directionName(head, tail, d.reversed));
}

/**
 * Said when a draft is not published because of the recordings it was drawn from: which of its
 * directions, that their contributor withdrew, and what can be done. Another editor's draft is
 * theirs to draw again or to discard (discard_draft), so nobody else is told to. Drawn again in
 * two saves it is still the recording's (isDrawnAnew), so the words ask for it in one.
 */
export async function withdrawnWords(draft: DraftRow, ids: readonly string[]): Promise<string> {
  const own = !(await isHeldByAnother(draft));
  if (draft.kind === 'hotspot')
    return `This hintuan was drawn from a recording whose contributor withdrew their consent, so it can’t be published. ${own ? 'Discard' : 'Its editor can discard'} the draft, then draw it another way.`;
  const names = await namesOf(draft, ids);
  const next = own ? 'Draw' : 'Its editor can draw';
  if (ids.length === 1)
    return `${names[0] ?? 'One of its directions'} was drawn from a recording whose contributor withdrew their consent, so this route can’t be published. ${next} all of that direction again before saving, keeping none of its points, or discard the draft.`;
  return `${names.join(' and ') || 'Its directions'} were drawn from recordings whose contributors withdrew their consent, so this route can’t be published. ${next} all of each again before saving, keeping none of its points, or discard the draft.`;
}
