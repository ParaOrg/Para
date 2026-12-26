import { useId, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { Direction } from '@/features/routes/model/routes';

import { DirectionRow } from './direction-row';
import type { RouteFromHere } from './route-line-facts';

/** How many show before "View more". */
const FIRST_ROWS = 2;

interface RoutesFromHereProps<V extends Direction> {
  /** The other routes out of the place the open direction starts at (routesFromHere). */
  routes: readonly RouteFromHere<V>[];
  hotspots: Parameters<typeof DirectionRow>[0]['hotspots'];
  /** One pressed: it opens in this one's place. */
  onOpen: (direction: V) => void;
}

/** The other routes out of where the open one starts (Figma 50:223); none, no section. */
export function RoutesFromHere<V extends Direction>({
  routes,
  hotspots,
  onOpen,
}: RoutesFromHereProps<V>) {
  const heading = useId();
  const [isWhole, setIsWhole] = useState(false);
  if (routes.length === 0) return null;
  const shown = isWhole ? routes : routes.slice(0, FIRST_ROWS);
  const more = routes.length - shown.length;
  return (
    <section aria-labelledby={heading} className="flex w-full flex-col gap-2">
      <h3 id={heading} className="text-base/6 font-bold text-para-text-primary">
        Other routes from here
      </h3>
      <ul className="-mx-2 flex flex-col gap-1">
        {shown.map(({ direction, isBothWays }) => (
          <li key={direction.id}>
            <DirectionRow
              direction={direction}
              hotspots={hotspots}
              extra={isBothWays ? 'both ways' : 'one way'}
              onClick={() => onOpen(direction)}
            />
          </li>
        ))}
      </ul>
      {more > 0 && (
        <Button
          variant="plain"
          label={`View ${more} more destination${more === 1 ? '' : 's'}`}
          onClick={() => setIsWhole(true)}
        />
      )}
    </section>
  );
}
