import { useMemo, useState } from 'react';

import type { SpotSource } from './spot-source';
import { STREET_FILES, type StreetIndex, type StreetLoaders } from './street-files';
import { neededKeys, streetReader, streetsFor, type StreetFilesRead } from './street-reader';

type IndexState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; index: StreetIndex }
  | { status: 'failed' };

/**
 * The streets as place search reads them: among the studio's spots (useWithStreets), and the
 * public map's spots on their own (useStreetSpots).
 */
export interface StreetSearch {
  /** The index's: whether the streets can be searched at all. */
  status: SpotSource['status'];
  /** For the line under the results: failed only when this query needs a file that failed. */
  statusFor: (query: string) => SpotSource['status'];
  /** Any street file failed to read, whatever the query: "Try again" reads it again. */
  hasFailedFile: boolean;
  ask: () => void;
  retry: () => void;
  search: SpotSource['search'];
  /** The credit the streets' licence asks for, once the index is read. */
  attribution: string | null;
}

const NO_FILES: StreetFilesRead = new Map();

/**
 * Place search's streets: nothing until asked (the field's focus or the first letter), then
 * the small index, and each street file only when a query first needs it (street-reader.ts). A
 * failure stays one until "Try again". Given `load` (stories, checks), a stand-in is read instead.
 */
export function useStreets(load: StreetLoaders = STREET_FILES): StreetSearch {
  const [index, setIndex] = useState<IndexState>({ status: 'idle' });
  const [files, setFiles] = useState<StreetFilesRead>(NO_FILES);
  const [reader] = useState(() => streetReader(load.file, setFiles));

  const start = () => {
    setIndex({ status: 'loading' });
    load.index().then(
      (read) => setIndex({ status: 'ready', index: read }),
      (error: unknown) => {
        console.warn('Street search could not read the street index.', error);
        setIndex({ status: 'failed' });
      },
    );
  };

  // A new function once the index is read and as each file comes in, and only then: place
  // search's rows memo keys on it.
  const keys = useMemo(
    () => (index.status === 'ready' ? new Set(index.index.keys) : null),
    [index],
  );
  const search = useMemo<SpotSource['search']>(
    () => (keys ? (query, from) => streetsFor(query, from, keys, files, reader.request) : () => []),
    [keys, files, reader],
  );

  return {
    status: index.status,
    statusFor: (query) => {
      if (!keys) return index.status;
      const needed = [...neededKeys(query, keys)];
      return needed.some((key) => files.get(key) === 'failed') ? 'failed' : 'ready';
    },
    hasFailedFile: [...files.values()].includes('failed'),
    ask: () => {
      if (index.status === 'idle') start();
    },
    // The index only if it failed: reloading a good one would empty the rows meanwhile.
    retry: () => {
      if (index.status === 'failed') start();
      reader.forgetFailures();
    },
    search,
    attribution: index.status === 'ready' ? index.index.attribution : null,
  };
}
