import type { MouseEvent } from 'react';

import { cn } from '@/shared/utils/cn';

import paraLogo from '../auth/para-logo.svg';
import { CONTRIBUTIONS } from '../data/env';
import { goToStudioAddress, mapAddress, OSM_ROUTES_ADDRESS } from '../maps/studio-view';

interface NavLink {
  label: string;
  address: string;
  isCurrent: boolean;
}

const LINKS: readonly NavLink[] = [
  { label: 'Map', address: mapAddress('playground'), isCurrent: false },
  ...(CONTRIBUTIONS
    ? [{ label: 'Contributors', address: mapAddress('contributors'), isCurrent: false }]
    : []),
  { label: 'OSM routes', address: OSM_ROUTES_ADDRESS, isCurrent: true },
];

/** A plain click stays in the studio's own history; Ctrl, ⌘ or a middle click opens a tab. */
function handleNavigate(event: MouseEvent<HTMLAnchorElement>, address: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  event.preventDefault();
  goToStudioAddress(address);
}

/**
 * The studio's top bar as the OSM routes page draws it (4997:2760): the logo and Studio, then
 * Map, Contributors (where its map is on) and OSM routes. The drawn account button is left out
 * until the owner says what it does here: the map's account pill stays on the map.
 */
export function OsmPageBar() {
  return (
    <header
      // What lies under the bar finds its edge by this (use-page-bar-bottom.ts).
      data-osm-page-bar
      className="flex h-14 shrink-0 items-center gap-6 border-b border-stroke-secondary px-8"
    >
      <span className="flex items-center gap-2 text-sm/5 font-semibold text-text-primary">
        <img src={paraLogo} alt="Para" className="h-4" />
        Studio
      </span>
      <nav aria-label="Studio" className="flex items-center gap-1">
        {LINKS.map(({ label, address, isCurrent }) => (
          <a
            key={label}
            href={address}
            aria-current={isCurrent ? 'page' : undefined}
            onClick={(event) => handleNavigate(event, address)}
            className={cn(
              'flex h-8 items-center border-b-2 px-2 text-sm/5 font-medium focus-visible:outline-2 focus-visible:outline-stroke-dark',
              isCurrent
                ? 'border-parabrand-11 text-parabrand-11'
                : 'border-transparent text-text-primary hover:text-text-secondary',
            )}
          >
            {label}
          </a>
        ))}
      </nav>
    </header>
  );
}
