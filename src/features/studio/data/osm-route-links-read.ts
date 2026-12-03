import * as z from 'zod/mini';

import { routeName } from '@/features/routes/model/route-names';
import { loopName } from '@/features/routes/model/routes';

import { parsed, readAll } from './read-all';
import { requireSupabase } from './supabase';

/** A Para route an OSM relation was drawn as, named as the studio names it. */
export interface DrawnRoute {
  routeId: string;
  name: string;
}

/** Each OSM relation's Para routes, by relation id; a relation drawn as none is absent. */
export type DrawnRoutesByRelation = ReadonlyMap<number, readonly DrawnRoute[]>;

const linkSchema = z.pipe(
  z.object({ osm_relation_id: z.number(), route_id: z.string() }),
  z.transform(({ osm_relation_id, route_id }) => ({
    relationId: osm_relation_id,
    routeId: route_id,
  })),
);

const routeSchema = z.pipe(
  z.object({
    id: z.string(),
    signboard: z.nullable(z.string()),
    via: z.nullable(z.string()),
    is_loop: z.boolean(),
    head_stop_id: z.nullable(z.string()),
    tail_stop_id: z.nullable(z.string()),
  }),
  z.transform(({ id, signboard, via, is_loop, head_stop_id, tail_stop_id }) => ({
    id,
    signboard,
    via,
    isLoop: is_loop,
    headHotspotId: head_stop_id,
    tailHotspotId: tail_stop_id,
  })),
);

const hotspotSchema = z.object({ id: z.string(), name: z.string() });

export type OsmRouteLink = z.infer<typeof linkSchema>;
export type LinkedRoute = z.infer<typeof routeSchema>;

/** How many ids one `in` filter carries, to keep the address short. */
const IDS_PER_ASK = 100;

function chunks<T>(items: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let at = 0; at < items.length; at += IDS_PER_ASK)
    out.push(items.slice(at, at + IDS_PER_ASK));
  return out;
}

/**
 * The relations' Para routes: a link counts only while its route is on the map (approved in
 * `route`). A link to a route that is only a draft, or was taken down, is left out.
 */
export function drawnRoutesByRelation(
  links: readonly OsmRouteLink[],
  routes: readonly LinkedRoute[],
  hotspotNames: ReadonlyMap<string, string>,
): DrawnRoutesByRelation {
  const byId = new Map(routes.map((route) => [route.id, route]));
  const drawn = new Map<number, DrawnRoute[]>();
  for (const { relationId, routeId } of links) {
    const route = byId.get(routeId);
    if (!route) continue;
    // Named as the review list names a route (publication.ts), its fallbacks too.
    const name = route.isLoop
      ? loopName(route.signboard || 'Unnamed loop', route.via)
      : routeName(
          hotspotNames.get(route.headHotspotId ?? '') ?? 'Unknown head',
          hotspotNames.get(route.tailHotspotId ?? '') ?? 'Unknown tail',
          route.via,
        );
    drawn.set(relationId, [...(drawn.get(relationId) ?? []), { routeId, name }]);
  }
  return drawn;
}

/** Which Para routes each OSM relation is drawn as (`osm_route_link`, editors only). */
export async function fetchDrawnRoutes(): Promise<DrawnRoutesByRelation> {
  const client = requireSupabase();
  const linkRows = await readAll<unknown>((from, to) =>
    client
      .from('osm_route_link')
      .select('osm_relation_id, route_id', { count: 'exact' })
      .order('osm_relation_id')
      .order('route_id')
      .range(from, to),
  );
  const links = parsed(linkSchema, linkRows, 'link to an OSM route');
  const routeIds = [...new Set(links.map((link) => link.routeId))];
  const routes = await askAll(routeIds, async (ids) => {
    const { data, error } = await client
      .from('route')
      .select('id, signboard, via, is_loop, head_stop_id, tail_stop_id')
      .eq('status', 'approved')
      .in('id', ids);
    if (error) throw new Error(error.message);
    return parsed(routeSchema, data, 'route linked to OSM');
  });
  const hotspotIds = [
    ...new Set(routes.flatMap((route) => [route.headHotspotId, route.tailHotspotId])),
  ].filter((id) => id !== null);
  const hotspots = await askAll(hotspotIds, async (ids) => {
    const { data, error } = await client.from('stop').select('id, name').in('id', ids);
    if (error) throw new Error(error.message);
    return parsed(hotspotSchema, data, 'hotspot of a route linked to OSM');
  });
  return drawnRoutesByRelation(
    links,
    routes,
    new Map(hotspots.map((hotspot) => [hotspot.id, hotspot.name])),
  );
}

/** One read per chunk of ids, together; none for no ids. */
async function askAll<T>(ids: readonly string[], ask: (ids: string[]) => Promise<T[]>) {
  return (await Promise.all(chunks(ids).map(ask))).flat();
}
