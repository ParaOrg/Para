import { useId } from 'react';

import { routeCount, type SignboardRoute } from './signboard-routes';

/** The routes that list a signboard, and which way round (Figma 5485:10417). */
export function SignboardRoutesList({ routes }: { routes: readonly SignboardRoute[] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex w-full flex-col gap-2.5">
      <h3 id={headingId} className="text-sm/5 font-semibold text-text-primary">
        {routes.length > 0 ? `Shown on ${routeCount(routes.length)}` : 'Not shown on any route yet'}
      </h3>
      {routes.length > 0 && (
        <ul aria-labelledby={headingId} className="flex flex-col gap-2.5">
          {routes.map((route) => (
            <li
              key={route.routeId}
              data-testid="signboard-route"
              className="flex items-center gap-3 text-sm/5"
            >
              <span className="min-w-0 flex-1 truncate text-text-primary">{route.name}</span>
              <span className="shrink-0 text-xs/4 text-text-tertiary">{route.ways}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
