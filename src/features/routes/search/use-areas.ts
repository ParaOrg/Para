import { useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';
import { retryingImport } from '@/shared/utils/retrying-import';

import { searchAreas, searchableAreas, type AreaMatch } from '../model/area-search';
import type { Area, AreaOutlineGeometry } from '../published/area-file-schema';
import type { AreaIndexRead } from '../published/fetch-areas';

/** Where the area index and outlines come from: the files, or stand-ins (stories). */
export interface AreaLoaders {
  index: () => Promise<AreaIndexRead>;
  outline: (areaId: string) => Promise<AreaOutlineGeometry>;
}

/** The reader, fetched the first time a search asks: no page carries it. */
const reader = retryingImport(() => import('../published/fetch-areas'));

export const AREA_FILES: AreaLoaders = {
  index: () => reader().then((read) => read.fetchAreaIndex()),
  outline: (areaId) => reader().then((read) => read.fetchAreaOutline(areaId)),
};

/**
 * The areas for place search, on the public map and in the studio: read on the first letter, as
 * the landmarks are, and listed after Para's places. What a pick does is the caller's.
 */
export interface AreaSource {
  status: 'idle' | 'loading' | 'ready' | 'failed';
  /** Read the index, once: nothing while loading, loaded or failed. */
  ask: () => void;
  /** Read it again after a failure. */
  retry: () => void;
  /** Every area the query matches, best first (the rows list the first few); none until ready. */
  search: (query: string, from: LngLat | null) => AreaMatch[];
  /** The credit the data's licence asks for; empty until ready. */
  attribution: string;
  /** Every area as the index holds it, for the "kind · area" words (area-words.ts); empty until ready. */
  list: readonly Area[];
  /** Every area's OpenStreetMap id, the landmark file's own kind of id; empty until ready. */
  ids: ReadonlySet<string>;
  onPick: (area: Area) => void;
}

type AreasState =
  | { status: 'idle' | 'loading' | 'failed' }
  | {
      status: 'ready';
      search: AreaSource['search'];
      attribution: string;
      list: readonly Area[];
      ids: Set<string>;
    };

const NONE = () => [];
const NO_AREAS: readonly Area[] = [];
const NO_IDS: ReadonlySet<string> = new Set();

/**
 * OpenStreetMap's cities, municipalities and barangays for place search: nothing until `ask`. The
 * search function is made once, as the index is read, so the search's memo keys on it. A failure
 * stays a failure until `retry`, so a search offline is not refetching on every keystroke.
 */
export function useAreas(onPick: (area: Area) => void, load: AreaLoaders = AREA_FILES): AreaSource {
  const [state, setState] = useState<AreasState>({ status: 'idle' });

  const start = () => {
    setState({ status: 'loading' });
    load.index().then(
      (read) => {
        const areas = searchableAreas(read.areas);
        setState({
          status: 'ready',
          search: (query, from) => searchAreas(query, areas, from),
          attribution: read.attribution,
          list: read.areas,
          ids: new Set(read.areas.map((area) => area.id)),
        });
      },
      (error: unknown) => {
        console.warn('Area search could not read the area index.', error);
        setState({ status: 'failed' });
      },
    );
  };

  return {
    status: state.status,
    ask: () => {
      if (state.status === 'idle') start();
    },
    retry: () => {
      if (state.status === 'failed') start();
    },
    search: state.status === 'ready' ? state.search : NONE,
    attribution: state.status === 'ready' ? state.attribution : '',
    list: state.status === 'ready' ? state.list : NO_AREAS,
    ids: state.status === 'ready' ? state.ids : NO_IDS,
    onPick,
  };
}
