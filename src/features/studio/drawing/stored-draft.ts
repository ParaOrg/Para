import * as z from 'zod/mini';

import { lngLatSchema } from '@/features/routes/model/geojson-schema';
import type { LngLat, Segment } from '@/shared/utils/geo';

import type { AreaTarget, Borrow, DrawnUpload, Target } from './drawing-types';

/** A gap still waiting for the router when the draft was written is marked `pending`. */
export type DraftSegment = Segment & { pending?: boolean };

export interface Draft {
  controlPoints: LngLat[];
  segments: DraftSegment[];
  target: Target;
  area?: AreaTarget | null;
  borrow?: Borrow | null;
  /** Index of the join point, when new points go in before a borrowed end. */
  join?: number | null;
  /** The upload the drawing began from, asked about before each save; absent in an older draft. */
  upload?: DrawnUpload | null;
}

/**
 * The draft as it is stored: the keys the contract was written with, where a
 * direction is `variantId` and a hotspot `stopId` (the database's words). The
 * app says directionId and hotspotId (CONTEXT.md); this file is the one place
 * that translates, so a draft left by an older build still reads and the
 * suites that write one still hold.
 */
export const storedDraftSchema = z.object({
  controlPoints: z.array(lngLatSchema),
  segments: z.optional(
    z.array(
      z.object({
        snap: z.enum(['snapped', 'freehand']),
        coordinates: z.array(lngLatSchema),
        streets: z.optional(z.array(z.object({ name: z.string(), metres: z.number() }))),
        pending: z.optional(z.boolean()),
        handles: z.optional(z.tuple([lngLatSchema, lngLatSchema])),
      }),
    ),
  ),
  target: z.object({ routeId: z.nullable(z.string()), variantId: z.nullable(z.string()) }),
  area: z.optional(
    z.nullable(z.object({ kind: z.enum(['terminal', 'hintuan']), stopId: z.nullable(z.string()) })),
  ),
  borrow: z.optional(
    z.nullable(z.object({ variantId: z.string(), part: z.enum(['start', 'end']) })),
  ),
  join: z.optional(z.nullable(z.number())),
  upload: z.optional(z.nullable(z.object({ id: z.string(), isDenied: z.boolean() }))),
});
type StoredDraft = z.infer<typeof storedDraftSchema>;

export const toStored = (d: Draft): StoredDraft => ({
  controlPoints: d.controlPoints,
  segments: d.segments,
  target: { routeId: d.target.routeId, variantId: d.target.directionId },
  area: d.area ? { kind: d.area.kind, stopId: d.area.hotspotId } : d.area,
  borrow: d.borrow ? { variantId: d.borrow.directionId, part: d.borrow.part } : d.borrow,
  join: d.join,
  upload: d.upload,
});

export const fromStored = (d: StoredDraft): Draft => ({
  controlPoints: d.controlPoints,
  segments: d.segments ?? [],
  target: { routeId: d.target.routeId, directionId: d.target.variantId },
  area: d.area ? { kind: d.area.kind, hotspotId: d.area.stopId } : d.area,
  borrow: d.borrow ? { directionId: d.borrow.variantId, part: d.borrow.part } : d.borrow,
  join: d.join,
  upload: d.upload,
});
