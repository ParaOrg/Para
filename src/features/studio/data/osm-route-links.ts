import * as z from 'zod/mini';

import { requireSupabase } from './supabase';

/** Postgres's code for a row its rules refuse, as row security does for a non-editor. */
const INSUFFICIENT_PRIVILEGE = '42501';

/** Which OpenStreetMap route relation a Para route was drawn from (`osm_route_link`). */
const osmRouteLinkSchema = z.pipe(
  z.object({
    osmRelationId: z.number().check(z.int(), z.positive()),
    routeId: z.guid(),
    osmVersion: z.number().check(z.int(), z.positive()),
  }),
  z.transform(({ osmRelationId, routeId, osmVersion }) => ({
    osm_relation_id: osmRelationId,
    route_id: routeId,
    osm_version: osmVersion,
  })),
);

export type OsmRouteLink = z.input<typeof osmRouteLinkSchema>;

/**
 * Records that a route was drawn from an OSM relation. The table takes no updates, so a link
 * already there (a re-save, or another editor's) is left as it is rather than refused; the
 * server stamps who linked it and when. Throws, in the editor's words, when the link was refused.
 */
export async function linkOsmRoute(link: OsmRouteLink): Promise<void> {
  const parsed = osmRouteLinkSchema.safeParse(link);
  if (!parsed.success) throw new Error('the route or the OSM relation was not whole');
  const row = parsed.data;
  const { error } = await requireSupabase()
    .from('osm_route_link')
    .upsert(row, { onConflict: 'osm_relation_id,route_id', ignoreDuplicates: true });
  if (!error) return;
  // The database's own words are for whoever reads the console; the editor gets why.
  console.warn(`An OSM route link was refused: ${error.code} ${error.message}`);
  throw new Error(
    error.code === INSUFFICIENT_PRIVILEGE
      ? 'this account may not record links'
      : 'the database did not take it',
  );
}
