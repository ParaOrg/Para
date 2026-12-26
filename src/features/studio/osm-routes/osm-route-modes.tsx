import type { ComponentType } from 'react';

import { BusIcon, JeepneyIcon, TrainIcon, UvExpressIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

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

/** The studio's mode/* and mode/on-* colours, which the commuter's tokens hold alike. */
const MODE_FILL: Record<OsmRouteKind, string> = {
  jeepney: 'bg-commuter-mode-jeep text-commuter-mode-on-jeep',
  uv: 'bg-commuter-mode-uv text-commuter-mode-on-uv',
  bus: 'bg-commuter-mode-bus text-commuter-mode-on-bus',
  rail: 'bg-commuter-mode-mrt-3 text-commuter-mode-on-mrt-3',
};

type TileSize = 'row' | 'card' | 'title';

const TILE: Record<TileSize, string> = {
  row: 'size-8 rounded-lg *:size-5',
  card: 'size-9 rounded-lg *:size-5',
  title: 'size-10 rounded-xl *:size-6',
};

interface ModeTileProps {
  kind: OsmRouteKind;
  /** In a table's row, on a card or a list's row, or beside a title. */
  size: TileSize;
}

/** A kind's vehicle on a tile of its colour. Decorative: the words beside it name the kind. */
export function ModeTile({ kind, size }: ModeTileProps) {
  const Icon = MODE_ICONS[kind];
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center *:block', TILE[size], MODE_FILL[kind])}
    >
      <Icon />
    </span>
  );
}
