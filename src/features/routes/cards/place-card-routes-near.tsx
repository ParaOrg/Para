import { Fragment, useId } from 'react';

import type { NearRoute, PlaceNear } from '../search/place-near';
import { SearchFailedLine } from '../search/search-failed-line';
import { SearchTypeIcon } from '../search/search-type-icon';

interface PlaceCardRoutesNearProps {
  /** The hintuans near, nearest first; an area's own, by name. */
  near: readonly PlaceNear[];
  onRoute: (route: NearRoute) => void;
  /** A file of theirs didn't load, so there may be more: asks for it again. */
  onRetry?: () => void;
  /** Puts the focus on the card, as "Try again" goes. */
  onFocusCard: () => void;
}

/**
 * The place card's "Routes near here" (Figma frame 6, 5390:3253): each hintuan near with how far
 * it is, straight-line (none for one inside the area picked), and under it the names of its routes, each opening its cards.
 */
export function PlaceCardRoutesNear({
  near,
  onRoute,
  onRetry,
  onFocusCard,
}: PlaceCardRoutesNearProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col pb-4">
      <h3 id={titleId} className="px-4 pt-3 pb-1 text-xs/4 font-semibold text-text-secondary">
        Routes near here
      </h3>
      {near.length === 0 && !onRetry && (
        <p className="px-4 py-2 text-sm/5 text-text-secondary">No Para routes near here yet</p>
      )}
      {near.length > 0 && (
        <ul>
          {near.map(({ id, icon, name, detail, routes }) => (
            <li key={id}>
              <div className="flex items-center gap-3 py-2 pr-3 pl-4">
                <SearchTypeIcon kind={icon} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm/5">
                  <p className="truncate text-text-primary">{name}</p>
                  <p className="truncate text-text-secondary">{detail}</p>
                </div>
              </div>
              {/* Under the words, past the icon: 16, 24 and 12. */}
              <p className="pr-4 pb-2.5 pl-13 text-sm/5 font-semibold text-brand-surface">
                {routes.map((route, index) => (
                  <Fragment key={route.routeId}>
                    {index > 0 && <span aria-hidden> · </span>}
                    <button
                      type="button"
                      onClick={() => onRoute(route)}
                      className="rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-surface"
                    >
                      {route.name}
                    </button>
                  </Fragment>
                ))}
              </p>
            </li>
          ))}
        </ul>
      )}
      {onRetry && <SearchFailedLine onRetry={onRetry} onFocusField={onFocusCard} />}
    </section>
  );
}
