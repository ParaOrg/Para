import * as z from 'zod/mini';

import { boundSchema } from '@/features/routes/model/hotspot-schema';

import { assertNotAnothersDraft } from './draft-guard';
import { draftOf } from './drafts';
import {
  ENTRY_POINTS_SELECT,
  entryPointRowsSchema,
  entryPointsOfRows,
  toEntryPoint,
} from './entry-points';
import { hotspotPayloadSchema, NOTHING_KEPT, type KeptHotspot } from './hotspot-draft-state';
import { parsed } from './read-all';
import type { DraftBase } from './route-draft-state';
import { requireSupabase } from './supabase';

/** The approved row's own bound and entry points, which a draft may leave as they are. */
const approvedFieldsSchema = z.object({
  bound: z.optional(z.nullable(boundSchema)),
  stop_entry_point: z.optional(entryPointRowsSchema),
});

function approvedFieldsOf(row: unknown): KeptHotspot['approved'] {
  const [fields] = parsed(approvedFieldsSchema, [row], 'hotspot');
  return {
    bound: fields.bound ?? null,
    entryPoints: entryPointsOfRows(fields.stop_entry_point ?? []),
  };
}

/**
 * What a hotspot's next draft builds on: the draft kept for it, else the
 * approved row, and what a save keeps of whichever it is: the station line,
 * the bound and the entry points. A kept draft from before the last two says
 * neither, so the approved row's bound is read for its links.
 */
export async function hotspotDraftBase(
  hotspotId: string,
): Promise<{ base: DraftBase; kept: KeptHotspot }> {
  const draft = await draftOf('hotspot', hotspotId);
  await assertNotAnothersDraft(draft);
  const approvedRow = requireSupabase()
    .from('stop')
    .select(`revision, line, bound, ${ENTRY_POINTS_SELECT}`)
    .eq('id', hotspotId);
  if (draft) {
    const [payload] = parsed(hotspotPayloadSchema, [draft.payload], 'hotspot draft');
    const approved = draft.is_new ? null : await approvedRow.maybeSingle();
    if (approved?.error) throw new Error(approved.error.message);
    return {
      base: {
        subjectId: hotspotId,
        isNew: draft.is_new,
        baseRevision: draft.base_revision,
        draft: { id: draft.id, revision: draft.revision },
      },
      kept: {
        line: payload.stop.line ?? null,
        bound: payload.stop.bound,
        entryPoints: payload.entry_points?.map(toEntryPoint),
        // No row: deleted since, which publishing the draft will say.
        approved: approved?.data ? approvedFieldsOf(approved.data) : NOTHING_KEPT.approved,
      },
    };
  }
  const { data, error } = await approvedRow.single();
  if (error) throw new Error(error.message);
  return {
    base: { subjectId: hotspotId, isNew: false, baseRevision: data.revision, draft: null },
    kept: { line: data.line, approved: approvedFieldsOf(data) },
  };
}

/** Whether a hotspot is in the published rows, on the map or taken off it. */
export async function isHotspotSaved(hotspotId: string): Promise<boolean> {
  const { data, error } = await requireSupabase().from('stop').select('id').eq('id', hotspotId);
  if (error) throw new Error(`Para could not check whether it is on the map: ${error.message}`);
  return data.length > 0;
}
