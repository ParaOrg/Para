import { useId } from 'react';

import { PanelChoice } from './panel-choice';
import { RouteSign } from '../common/map-signs';

/** A start other than drawing by hand: from an OSM route, or an old Para one. */
export type OtherStart = 'osm' | 'old-para';

interface StartChoicesProps {
  onStartFrom: (start: OtherStart) => void;
}

/**
 * Under the points of a route with none yet (the studio's Figma, D1): the two other ways to start it,
 * those the + menu has, an OpenStreetMap line or one of the old app's.
 */
export function StartChoices({ onStartFrom }: StartChoicesProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex shrink-0 flex-col gap-2 font-sn-pro">
      <h3 id={headingId} className="text-sm/5 font-semibold text-para-text-primary">
        Or start from
      </h3>
      <PanelChoice
        icon={<RouteSign />}
        title="A route from OSM"
        description="Trace an OpenStreetMap line"
        onClick={() => onStartFrom('osm')}
      />
      <PanelChoice
        icon={<RouteSign />}
        title="A route from old Para"
        description="Use a line from the old app"
        onClick={() => onStartFrom('old-para')}
      />
    </section>
  );
}
