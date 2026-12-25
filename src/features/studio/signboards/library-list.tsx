import { useId, useState, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';

import { LibraryFilterTabs } from './library-filter';
import { LibraryRow } from './library-row';
import { LibrarySearchField } from './library-search-field';
import { LibraryTitle } from './library-title';
import { matchingSignboards, placesLine, type LibraryFilter } from './signboard-places';
import { byRoutes } from './signboard-routes';
import type { Signboard } from '../data/signboard-library-read';
import { AddIcon } from '../panels/new-menu-icons';

interface LibraryListProps {
  /** Those in the library: none taken out. */
  signboards: readonly Signboard[];
  hotspots: readonly Hotspot[];
  /** Every direction on the map: which routes list a signboard. */
  directions: readonly Direction[];
  onOpen: (signboardId: string) => void;
  onAdd: () => void;
  onBack: () => void;
}

/** All signboards (Figma 5485:10315): searched by name or hotspot, those most used first. */
export function LibraryList({
  signboards,
  hotspots,
  directions,
  onOpen,
  onAdd,
  onBack,
}: LibraryListProps) {
  const titleId = useId();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const withoutHotspot = signboards.filter((s) => s.hotspotIds.length === 0);
  const listed = byRoutes(
    matchingSignboards(filter === 'all' ? signboards : withoutHotspot, hotspots, search),
    directions,
  );
  return (
    <section aria-labelledby={titleId} className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-3 border-b border-stroke-default p-4">
        <LibraryTitle
          id={titleId}
          title="Signboards"
          onBack={onBack}
          action={
            <Button
              variant="primary"
              size="small"
              label="Add"
              firstIcon={<AddIcon />}
              onClick={onAdd}
            />
          }
        />
        <LibrarySearchField value={search} onChange={setSearch} />
        <LibraryFilterTabs
          value={filter}
          counts={{ all: signboards.length, 'no-hotspot': withoutHotspot.length }}
          onChange={setFilter}
        />
      </div>
      {listed.length > 0 && (
        <ul
          aria-labelledby={titleId}
          className="min-h-0 flex-1 divide-y divide-stroke-default overflow-y-auto pb-[env(safe-area-inset-bottom)]"
        >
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
      <NothingListed isShown={listed.length === 0}>
        {emptyWords(signboards.length, search.trim(), filter)}
      </NothingListed>
    </section>
  );
}

function emptyWords(inLibrary: number, search: string, filter: LibraryFilter): string {
  if (inLibrary === 0) return 'No signboards yet. Add the first one.';
  if (search) return `No signboard matches “${search}”.`;
  return filter === 'no-hotspot' ? 'Every signboard has a hotspot.' : '';
}

/** A live region kept on the page, so what it says is heard as the list empties. */
function NothingListed({ isShown, children }: { isShown: boolean; children: ReactNode }) {
  return (
    <p role="status" className="px-4 py-6 text-center text-sm/5 text-text-tertiary empty:hidden">
      {isShown && children}
    </p>
  );
}
