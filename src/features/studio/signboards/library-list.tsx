import { useState } from 'react';

import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';

import { LibraryFilterTabs } from './library-filter';
import { LibraryListEmpty } from './library-list-empty';
import { LibraryRow } from './library-row';
import { LibrarySearchField } from './library-search-field';
import { matchingSignboards, placesLine, type LibraryFilter } from './signboard-places';
import { byRoutes } from './signboard-routes';
import type { Signboard } from '../data/signboard-library-read';

interface LibraryListProps {
  /** Those in the library: none taken out. */
  signboards: readonly Signboard[];
  hotspots: readonly Hotspot[];
  /** Every direction on the map: which routes list a signboard. */
  directions: readonly Direction[];
  onOpen: (signboardId: string) => void;
  onAdd: () => void;
}

/** All signboards (Figma 69:765): searched by name or hotspot, those most used first. */
export function LibraryList({ signboards, hotspots, directions, onOpen, onAdd }: LibraryListProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const withoutHotspot = signboards.filter((s) => s.hotspotIds.length === 0);
  const listed = byRoutes(
    matchingSignboards(filter === 'all' ? signboards : withoutHotspot, hotspots, search),
    directions,
  );
  if (signboards.length === 0) return <LibraryListEmpty reason="no-signboards" onAdd={onAdd} />;
  return (
    <div className="flex flex-col gap-4">
      {/* The search stays in sight as the list goes by under it. */}
      <div className="sticky top-0 z-10 flex flex-col gap-4 bg-para-surface-default">
        <LibrarySearchField value={search} onChange={setSearch} />
        <LibraryFilterTabs
          value={filter}
          counts={{ all: signboards.length, 'no-hotspot': withoutHotspot.length }}
          onChange={setFilter}
        />
      </div>
      {listed.length > 0 && (
        <ul aria-label="Signboards" className="flex flex-col gap-1">
          {listed.map(({ signboard, routes }) => (
            <LibraryRow
              key={signboard.id}
              signboard={signboard}
              places={placesLine(signboard.hotspotIds, hotspots)}
              routes={routes}
              onOpen={() => onOpen(signboard.id)}
            />
          ))}
        </ul>
      )}
      {/* Kept on the page, so what comes in it is heard as the list empties. */}
      <div aria-live="polite" className="empty:hidden">
        {listed.length === 0 &&
          (search.trim() ? (
            <LibraryListEmpty reason="no-match" search={search.trim()} />
          ) : (
            <LibraryListEmpty reason="all-have-hotspots" />
          ))}
      </div>
    </div>
  );
}
