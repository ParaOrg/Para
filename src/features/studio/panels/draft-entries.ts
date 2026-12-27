import * as z from 'zod/mini';

import type { HotspotKind } from '@/features/routes/model/hotspots';

import { draftedRouteOf, draftNameOf } from './drafted-route';
import { agoWords } from '../common/ago-words';
import type { Ride } from '../common/ride-tones';
import { editorNameOf } from '../data/draft-lock';
import type { DraftRow } from '../data/review-schema';

/** One draft as the Drafts panel lists it. */
export interface DraftEntry {
  id: string;
  name: string;
  /** What it is drawn as: a kind of hotspot, or a route's ride; null for a route's not known. */
  sign: HotspotKind | Ride | null;
  /** "Changed 2 hours ago"; another editor's says whose first. */
  detail: string;
}

interface DraftEntriesOptions {
  /** The places' names, which name the routes between them (useDraftPlaces). */
  places: ReadonlyMap<string, string>;
  /** Every editor's name, by account; empty until they are read. */
  editors: ReadonlyMap<string, string>;
  userId: string | null;
  /** When their ages are told from. */
  now: number;
}

const kindSchema = z.object({ stop: z.object({ kind: z.enum(['terminal', 'hintuan']) }) });

/** The drafts in two groups, the editor's own and the others', each in the order they were read. */
export function draftEntries(
  drafts: readonly DraftRow[],
  options: DraftEntriesOptions,
): { yours: DraftEntry[]; others: DraftEntry[] } {
  const isYours = (d: DraftRow) => d.editor_id !== null && d.editor_id === options.userId;
  return {
    yours: drafts.filter(isYours).map((d) => entryOf(d, null, options)),
    others: drafts
      .filter((d) => !isYours(d))
      .map((d) => entryOf(d, makerWords(d, options.editors), options)),
  };
}

/** Whose a draft is: never an id or an email. */
const makerWords = ({ editor_id: id }: DraftRow, editors: ReadonlyMap<string, string>): string =>
  id === null ? 'No editor now' : (editorNameOf(editors, id) ?? 'Another editor');

function entryOf(
  draft: DraftRow,
  maker: string | null,
  { places, now }: DraftEntriesOptions,
): DraftEntry {
  const ago = agoWords(draft.updated_at, now);
  const route = draft.kind === 'route' ? draftedRouteOf(draft, places) : null;
  return {
    id: draft.id,
    name: draftNameOf(draft, places),
    sign: draft.kind === 'route' ? (route?.ride ?? null) : hotspotKindOf(draft),
    detail: sentence([maker, route?.via && `via ${route.via}`, ago && `changed ${ago}`]),
  };
}

function hotspotKindOf(draft: DraftRow): HotspotKind {
  const kind = z.safeParse(kindSchema, draft.payload);
  return kind.success ? kind.data.stop.kind : 'hintuan';
}

/** Its parts in a line, the first with a capital: "Changed 2 hours ago". */
function sentence(parts: readonly (string | null | undefined)[]): string {
  const line = parts.filter(Boolean).join(' · ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}
