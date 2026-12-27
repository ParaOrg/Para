import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { routeCount, type SignboardRoute } from './signboard-routes';
import { RideIcon } from '../common/ride-icon';
import { RIDE_TILE, rideTone } from '../common/ride-tones';

/** The routes that list a signboard, and which way round (Figma 69:1690). */
export function SignboardRoutesList({ routes }: { routes: readonly SignboardRoute[] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex w-full flex-col gap-2 text-sm/5">
      <h3 id={headingId} className="font-semibold text-para-text-primary">
        {routes.length > 0 ? `Shown on ${routeCount(routes.length)}` : 'Not shown on any route yet'}
      </h3>
      {routes.length > 0 && (
        <ul aria-labelledby={headingId} className="flex flex-col gap-2">
          {routes.map((route) => (
            <li
              key={route.routeId}
              data-testid="signboard-route"
              className="flex items-center gap-3"
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-lg *:size-5',
                  RIDE_TILE[rideTone(route.ride)],
                )}
              >
                <RideIcon mode={route.ride?.mode} />
              </span>
              <span className="min-w-0 flex-1 break-words text-para-text-primary">
                {route.name}
              </span>
              <span className="shrink-0 text-para-text-secondary">{route.ways}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
