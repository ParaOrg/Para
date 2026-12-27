import * as z from 'zod/mini';

import { storedEntryPointSchema } from './entry-points';
import type { OwedLinks } from './place-links';

/**
 * A box's `stop` row (readHotspotRows) as its next draft must carry it: a
 * publish writes the whole row, so each column goes back exactly as it is.
 */
const storedBoxSchema = z.object({
  id: z.string(),
  revision: z.number(),
  name: z.string(),
  informal: z.nullable(z.string()),
  aliases: z.array(z.string()),
  kind: z.string(),
  note: z.nullable(z.string()),
  area: z.unknown(),
  point: z.unknown(),
  line: z.optional(z.nullable(z.string())),
  bound: z.optional(z.nullable(z.string())),
  stop_entry_point: z.optional(z.array(z.extend(storedEntryPointSchema, { position: z.number() }))),
});
export type StoredBox = z.infer<typeof storedBoxSchema>;

export const storedBoxOf = (row: unknown): StoredBox => storedBoxSchema.parse(row);

/** The box's draft with nothing changed but its links. Its bound and entry points are said only where it has them. */
export function unchangedPayload(
  box: StoredBox,
  links: OwedLinks['links'],
): Record<string, unknown> {
  const { name, informal, aliases, kind, note, area, point, line = null, bound } = box;
  const entryPoints = [...(box.stop_entry_point ?? [])].sort((a, b) => a.position - b.position);
  return {
    version: 1,
    stop: {
      ...{ name, informal, aliases, kind, note, area, point, line },
      ...(bound ? { bound } : {}),
    },
    links: links.map((l) => ({ route_variant_id: l.directionId, stop_sequence: l.sequence })),
    ...(entryPoints.length > 0
      ? { entry_points: entryPoints.map((e) => ({ bound: e.bound, point: e.point })) }
      : {}),
  };
}
