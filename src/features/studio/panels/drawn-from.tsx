import type { RouteStarts } from './use-route-starts';
import type { Drawing } from '../drawing/use-drawing';
import { OldParaRouteHint } from '../old-para-routes/old-para-route-hint';
import { OsmRouteHint } from '../osm-routes/osm-route-hint';

interface DrawnFromProps {
  starts: RouteStarts;
  draw: Pick<Drawing, 'focusMap'>;
}

/** The OSM or old Para route a line was seeded from, and the places to check in it (Figma 72:955). */
export function DrawnFrom({ starts: { osm, oldPara, lookAt }, draw }: DrawnFromProps) {
  // What was pressed goes out of sight with the rest: the map has the keyboard's focus.
  const forget = (start: { forget: () => void }) => () => {
    start.forget();
    draw.focusMap();
  };
  if (osm.route && osm.ends)
    return (
      <OsmRouteHint
        route={osm.route}
        ends={osm.ends}
        spots={osm.spots}
        onLookAt={lookAt}
        onForget={forget(osm)}
      />
    );
  if (oldPara.start)
    return (
      <OldParaRouteHint
        start={oldPara.start}
        spots={oldPara.spots}
        onLookAt={lookAt}
        onForget={forget(oldPara)}
      />
    );
  return null;
}
