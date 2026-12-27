import { sourceWords } from './form-small-words';
import type { RouteStarts } from './use-route-starts';
import type { SmallWords } from '../common/small-words';
import { osmRouteName } from '../osm-routes/osm-route-words';

/** The places to check in the OSM or old Para route a line was seeded from; null with none. */
export function placesToCheck({
  osm,
  oldPara,
}: Pick<RouteStarts, 'osm' | 'oldPara'>): SmallWords | null {
  if (osm.route) return sourceWords(osm.spots.length, osmRouteName(osm.route), 'OSM');
  if (oldPara.start)
    return sourceWords(oldPara.spots.length, oldPara.start.name, 'the old Para app');
  return null;
}
