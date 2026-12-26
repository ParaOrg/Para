import { ArrowRightIcon, IkotIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { nearRouteWords, type NearWayWords } from './near-route-words';
import { MODE_BADGE_LABEL } from './route-modes';
import { VehicleIcon } from './vehicle-icon';
import { liveryOf, type Livery } from '../model/liveries';
import type { Direction } from '../model/routes';
import type { NearRoute, NearWay } from '../model/routes-nearby';
import { vehicleOf } from '../model/vehicles';

interface NearRouteCardProps {
  route: NearRoute<Direction>;
  /** Its distances are from the middle of the map in sight, not from the commuter. */
  isFromMiddle: boolean;
  /** A way tapped: its trip, wearing the card's colour, from the place it is boarded. */
  onWay: (way: NearWay<Direction>, livery: Livery) => void;
}

/** The card's fill and what is written on it, by the kind of ride. */
const CARD_FILL = {
  jeep: 'bg-commuter-mode-jeep text-commuter-mode-on-jeep',
  'uv-express': 'bg-commuter-mode-uv text-commuter-mode-on-uv',
  ejeep: 'bg-commuter-mode-ejeep text-commuter-mode-on-ejeep',
  bus: 'bg-commuter-mode-bus text-commuter-mode-on-bus',
  'light-rail-way-one': 'bg-commuter-mode-lrt-1 text-commuter-mode-on-lrt-1',
  'light-rail-way-two': 'bg-commuter-mode-lrt-2 text-commuter-mode-on-lrt-2',
  'metro-rail-way-three': 'bg-commuter-mode-mrt-3 text-commuter-mode-on-mrt-3',
  ferry: 'bg-commuter-mode-ferry text-commuter-mode-on-ferry',
  'edsa-carousel': 'bg-commuter-mode-carousel text-commuter-mode-on-carousel',
} satisfies Record<Livery, string>;

/** A way while a finger is on it: its line's colour, a step from the card's. */
const WAY_PRESSED = {
  jeep: 'active:bg-commuter-mode-jeep-line',
  'uv-express': 'active:bg-commuter-mode-uv-line',
  ejeep: 'active:bg-commuter-mode-ejeep-line',
  bus: 'active:bg-commuter-mode-bus-line',
  'light-rail-way-one': 'active:bg-commuter-mode-lrt-1-line',
  'light-rail-way-two': 'active:bg-commuter-mode-lrt-2-line',
  'metro-rail-way-three': 'active:bg-commuter-mode-mrt-3-line',
  ferry: 'active:bg-commuter-mode-ferry-line',
  'edsa-carousel': 'active:bg-commuter-mode-carousel-line',
} satisfies Record<Livery, string>;

/**
 * A route near, both the ways it goes on one card (the commuter file's part 47:1017): what it
 * rides and how far off, the place to board, then a line for each way with where it goes and its
 * fare from there. Each way says its own distance, and its own place, only where they differ. A
 * way opens its trip, at a sheet's Low too (`data-opens-at-low`). Long names wrap, never cut.
 */
export function NearRouteCard({ route, isFromMiddle, onWay }: NearRouteCardProps) {
  const { direction } = route.ways[0];
  const livery = liveryOf(direction);
  const vehicle = vehicleOf(direction);
  const words = nearRouteWords(route, isFromMiddle);
  return (
    <div
      data-testid="near-origin"
      data-livery={livery}
      className={cn(
        'flex w-full flex-col gap-0.5 px-4 pt-3 pb-2 shadow-route-card-fill',
        CARD_FILL[livery],
      )}
    >
      <p className="flex min-h-6 items-center gap-1.5 text-sm/5 font-medium">
        {vehicle && (
          <>
            <span aria-hidden className="block size-6 shrink-0 *:size-full">
              <VehicleIcon vehicle={vehicle} />
            </span>
            <span className="shrink-0 font-semibold">{MODE_BADGE_LABEL[vehicle]}</span>
          </>
        )}
        <span className="min-w-0 flex-1">{words.distance}</span>
      </p>
      {words.place && (
        <p className="text-base-lower/6 font-semibold wrap-break-word">
          {words.place}
          {words.stationCode && <span className="ml-1.5">{words.stationCode}</span>}
        </p>
      )}
      <ul className="flex flex-col pt-1">
        {words.ways.map((way) => (
          <li key={way.way.direction.id}>
            <WayRow words={way} livery={livery} onOpen={() => onWay(way.way, livery)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

interface WayRowProps {
  words: NearWayWords;
  livery: Livery;
  onOpen: () => void;
}

/** One way the route goes, a button that opens its trip. */
function WayRow({
  words: { way, end, isLoop, note, distanceAndFare },
  livery,
  onOpen,
}: WayRowProps) {
  return (
    <button
      type="button"
      data-testid="near-item"
      data-direction={way.direction.id}
      data-opens-at-low=""
      onClick={onOpen}
      className={cn(
        // Past the card's padding, so the press reaches the card's edges; the line stops short.
        'relative -mx-4 flex w-[calc(100%+2rem)] items-center gap-1.5 px-4 py-1 text-left [-webkit-tap-highlight-color:transparent]',
        'before:absolute before:inset-x-4 before:top-0 before:h-px before:bg-current before:opacity-30',
        WAY_PRESSED[livery],
      )}
    >
      <span aria-hidden className="block size-5 shrink-0 *:size-full">
        {isLoop ? <IkotIcon /> : <ArrowRightIcon />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-xl/7 font-bold wrap-break-word">{end}</span>
        {/* The commas are for a screen reader: "Antipolo, Eastbound, ₱11–13" reads as three things. */}
        {note && (
          <span className="text-sm/5 font-medium">
            <span className="sr-only">, </span>
            {note}
          </span>
        )}
      </span>
      {distanceAndFare && (
        <span className="shrink-0 text-base-lower/6 font-semibold">
          <span className="sr-only">, </span>
          {distanceAndFare}
        </span>
      )}
    </button>
  );
}
