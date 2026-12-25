import * as z from 'zod/mini';

import { pointSchema, polygonSchema } from '@/features/routes/model/geojson-schema';
import { boundSchema } from '@/features/routes/model/hotspot-schema';
import type { HotspotRow } from '@/features/routes/model/hotspots';

import { isAnothersDraft } from './draft-lock';
import { storedEntryPointSchema, toEntryPoint } from './entry-points';
import type { DraftRow } from './review-schema';

/** The parts of a hotspot draft's payload Edit opens: its row, its links and its entry points (hotspotPayloadOf). */
const hotspotDraftFieldsSchema = z.object({
  stop: z.object({
    name: z.string(),
    informal: z.nullable(z.string()),
    aliases: z.array(z.string()),
    kind: z.enum(['terminal', 'hintuan']),
    note: z.nullable(z.string()),
    area: polygonSchema,
    point: pointSchema,
    line: z.optional(z.nullable(z.string())),
    bound: z.optional(z.nullable(boundSchema)),
  }),
  links: z.array(z.object({ route_variant_id: z.string() })),
  entry_points: z.optional(z.array(storedEntryPointSchema)),
});

/** A hotspot as Edit opens it, and the directions its terminal checklist starts ticked with. */
export interface HotspotToEdit {
  hotspot: HotspotRow;
  /** The draft's links; null when there is no draft, so the approved links stand. */
  linkedDirectionIds: string[] | null;
}

/**
 * The hotspot as the editor's own draft of it has it, else as approved. A
 * save builds on the draft (draft-reads.ts hotspotDraftBase), so opening the
 * approved outline and names would save them over the draft's changes. The
 * station line is the draft's, none where it says none, as publishing it would
 * have it. A bound or entry points the draft does not say, as one from before
 * them, stay the row's: saving and publishing it leaves them. Another editor's
 * draft, made since the form opened, is not theirs to start from: the save is
 * refused on it (draft-guard.ts).
 */
export function hotspotToEdit(
  approved: HotspotRow,
  draft: DraftRow | null,
  /** The signed-in editor. */
  userId: string | null,
): HotspotToEdit {
  if (!draft || (userId !== null && isAnothersDraft(draft, userId)))
    return { hotspot: approved, linkedDirectionIds: null };
  const { stop, links, entry_points: drafted } = hotspotDraftFieldsSchema.parse(draft.payload);
  const { bound: savedBound, entryPoints: savedPoints, ...saved } = approved;
  const { bound = savedBound, line = null, ...columns } = stop;
  const entryPoints = drafted?.map(toEntryPoint) ?? savedPoints ?? [];
  return {
    hotspot: {
      ...saved,
      ...columns,
      line,
      ...(bound ? { bound } : {}),
      ...(entryPoints.length > 0 ? { entryPoints } : {}),
    },
    linkedDirectionIds: links.map((l) => l.route_variant_id),
  };
}
