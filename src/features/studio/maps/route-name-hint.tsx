import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect, useState, type ComponentType } from 'react';

import { areTapsHeld } from '@/features/routes/map/held-taps';
import { featuresUnder } from '@/features/routes/map/hover-query';
import { LAYERS } from '@/features/routes/map/layers';
import { MODES, passesModePicks, type Mode } from '@/features/routes/model/mode-filter';
import { directionEnds, isLoop, type DirectionRow } from '@/features/routes/model/routes';
import {
  BusIcon,
  EJeepIcon,
  FerryIcon,
  JeepneyIcon,
  TrainIcon,
  UvExpressIcon,
} from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

const ICON = {
  jeep: JeepneyIcon,
  ejeep: EJeepIcon,
  uv: UvExpressIcon,
  bus: BusIcon,
  p2p: BusIcon,
  train: TrainIcon,
  ferry: FerryIcon,
} satisfies Record<Mode, ComponentType>;

/** A mode's sign, before the route's name. */
function ModeSign({ mode }: { mode: Mode }) {
  const Icon = ICON[mode];
  return (
    <span className="size-3.5 shrink-0 *:size-full">
      <Icon />
    </span>
  );
}

interface RouteNameHintProps {
  map: MapLibreMap | null;
  directions: readonly DirectionRow[];
}

/** Where the mouse is over saved routes, and theirs, the topmost first. */
interface Pointed {
  x: number;
  y: number;
  ids: string[];
}

/** `Cubao to Marikina`, or a loop's own name, and how many more routes share the road. */
function nameOf(route: DirectionRow, others: number): string {
  const { from, to } = directionEnds(route);
  const name = isLoop(route) ? `${from} ${to}` : `${from} to ${to}`;
  return others > 0 ? `${name} and ${others} more` : name;
}

/**
 * The name of the saved route under the mouse, beside the pointer (Figma 66:5179), to know a line
 * before opening it. A hint for the eye alone: a press on the line opens its card, which says the
 * same in words, so nothing is read out here. A finger has no pointer to rest, and gets none.
 */
export function RouteNameHint({ map, directions }: RouteNameHintProps) {
  const [pointed, setPointed] = useState<Pointed | null>(null);

  useEffect(() => {
    if (!map) return;
    const clear = () => setPointed(null);
    const handleMove = (e: MapMouseEvent) => {
      if (!window.matchMedia('(hover: hover)').matches || areTapsHeld(map) || map.isMoving())
        return clear();
      const ids = featuresUnder(map, e, [LAYERS.routesHit])
        .map((feature): unknown => feature.properties.id)
        .filter((id) => typeof id === 'string');
      setPointed(ids.length > 0 ? { x: e.point.x, y: e.point.y, ids: [...new Set(ids)] } : null);
    };
    map.on('mousemove', handleMove);
    map.on('mouseout', clear);
    map.on('movestart', clear);
    return () => {
      map.off('mousemove', handleMove);
      map.off('mouseout', clear);
      map.off('movestart', clear);
    };
  }, [map]);

  if (!map || !pointed) return null;
  const under = pointed.ids
    .map((id) => directions.find((direction) => direction.id === id))
    .filter((direction) => direction !== undefined);
  const [top] = under;
  if (!top) return null;
  const mode = MODES.find((kind) => passesModePicks(top, [kind]));
  const others = new Set(under.map((direction) => direction.routeId)).size - 1;
  // On the pointer's other side near the map's right edge, where the tools stand.
  const isFlipped = pointed.x > map.getContainer().clientWidth - 260;
  return (
    <div
      aria-hidden
      data-testid="route-name-hint"
      className="pointer-events-none absolute top-0 left-0 z-[4]"
      style={{ transform: `translate(${pointed.x}px, ${pointed.y}px)` }}
    >
      <span
        className={cn(
          'absolute top-4 flex max-w-60 items-center gap-1 rounded-md bg-card-jeep-surface px-2 py-1 font-sn-pro text-xs/4 font-bold whitespace-nowrap text-para-text-inverse',
          isFlipped ? 'right-3' : 'left-3',
        )}
      >
        {mode && <ModeSign mode={mode} />}
        <span className="truncate">{nameOf(top, others)}</span>
      </span>
    </div>
  );
}
