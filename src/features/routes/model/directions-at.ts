import type { HotspotLink } from './hotspots';
import type { Direction } from './routes';

/**
 * Each list of the map's directions by id, and each list of its links grouped by hotspot, made
 * once per list: the pages ask for a lookup on every render, the lists change only when the map is
 * loaded again, and walking every link for each place shown would grow with the whole map.
 */
const byIdOf = new WeakMap<readonly Direction[], Map<string, Direction>>();
const atHotspotOf = new WeakMap<readonly HotspotLink[], Map<string, string[]>>();

/** The direction ids linked to each hotspot, in sequence order, as a hotspot's card lists them. */
function directionIdsAt(links: readonly HotspotLink[]): Map<string, string[]> {
  const grouped = new Map<string, HotspotLink[]>();
  for (const link of links) {
    const group = grouped.get(link.hotspotId) ?? [];
    group.push(link);
    grouped.set(link.hotspotId, group);
  }
  const at = new Map<string, string[]>();
  for (const [hotspotId, group] of grouped) {
    const ids = group.sort((a, b) => a.sequence - b.sequence).map((link) => link.directionId);
    at.set(hotspotId, ids);
  }
  return at;
}

/** `cache`'s value for `key`, made by `make` the first time it is asked for. */
function madeOnce<K extends object, V>(cache: WeakMap<K, V>, key: K, make: () => V): V {
  const made = cache.get(key) ?? make();
  cache.set(key, made);
  return made;
}

/**
 * A lookup of the directions that stop at a hotspot, from the directions on the map and the map's
 * own links: what place search reads for a place's vehicles and a landmark's routes near here, on
 * the public map and in the studio alike. Nothing is made until the first hotspot is looked up, so
 * a page that renders it while the map loads pays nothing then.
 */
export function directionsAtHotspots(
  directions: readonly Direction[],
  links: readonly HotspotLink[],
): (hotspotId: string) => Direction[] {
  return (hotspotId) => {
    const byId = madeOnce(
      byIdOf,
      directions,
      () => new Map(directions.map((direction) => [direction.id, direction])),
    );
    const at = madeOnce(atHotspotOf, links, () => directionIdsAt(links));
    return (at.get(hotspotId) ?? [])
      .map((id) => byId.get(id))
      .filter((direction) => direction !== undefined);
  };
}
