import type { ComponentType } from 'react';

import { BusIcon, JeepneyIcon, TrainIcon, UvExpressIcon } from '@/shared/ui/route-icons';

import type { OsmRouteKind } from './osm-route-schema';

/** Each OSM route kind as the page names it. */
export const MODE_LABELS: Record<OsmRouteKind, string> = {
  jeepney: 'Jeepney',
  uv: 'UV Express',
  bus: 'Bus',
  rail: 'Rail',
};

const MODE_ICONS: Record<OsmRouteKind, ComponentType> = {
  jeepney: JeepneyIcon,
  uv: UvExpressIcon,
  bus: BusIcon,
  rail: TrainIcon,
};

interface OsmModeIconProps {
  kind: OsmRouteKind;
}

/** A kind's vehicle, the route cards' own drawing, 20 across in currentColor. */
export function OsmModeIcon({ kind }: OsmModeIconProps) {
  const Icon = MODE_ICONS[kind];
  return (
    <span className="block size-5 shrink-0 *:size-full" aria-hidden>
      <Icon />
    </span>
  );
}
