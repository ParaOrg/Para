import type { SpotMatch } from '@/features/routes/search/spot-source';
import type { LngLat } from '@/shared/utils/geo';

import type { StreetLoaders } from './street-files';
import { streetQueryForms, streetQueryKey } from './street-names';
import { searchStreets, searchableStreets, type SearchStreet } from './street-search';

/** The street files read so far, by key: their streets, or a read that failed. */
export type StreetFilesRead = ReadonlyMap<string, SearchStreet[] | 'failed'>;

/**
 * Reads each street file once, when a query first needs it. `request` may be called while place
 * search renders (its search is synchronous): it only starts the read, and the files read so far
 * come back through `onRead`, as a new map, once each read is in or has failed.
 */
export function streetReader(load: StreetLoaders['file'], onRead: (read: StreetFilesRead) => void) {
  const requested = new Set<string>();
  const read = new Map<string, SearchStreet[] | 'failed'>();
  const settle = (key: string, streets: SearchStreet[] | 'failed') => {
    read.set(key, streets);
    onRead(new Map(read));
  };
  return {
    request: (key: string): void => {
      if (requested.has(key)) return;
      requested.add(key);
      load(key).then(
        (file) => settle(key, searchableStreets(file)),
        (error: unknown) => {
          console.warn(`Studio search could not read the street file “${key}”.`, error);
          settle(key, 'failed');
        },
      );
    },
    /** The failed reads forgotten: the next query that needs one reads it again. */
    forgetFailures: (): void => {
      for (const [key, streets] of read) {
        if (streets !== 'failed') continue;
        read.delete(key);
        requested.delete(key);
      }
      onRead(new Map(read));
    },
  };
}

/**
 * The streets a query matches, over the files its forms need (those the index lists): null while
 * one is still being read, so place search does not call the query empty meanwhile. A file that
 * failed lists none; the source says it failed, with Try again.
 */
/** The files a query needs, of those the index lists: one, or two while a short form is half typed. */
export function neededKeys(query: string, keys: ReadonlySet<string>): Set<string> {
  return new Set(
    streetQueryForms(query).flatMap((form) => {
      const key = streetQueryKey(form);
      return key !== null && keys.has(key) ? [key] : [];
    }),
  );
}

export function streetsFor(
  query: string,
  from: LngLat | null,
  keys: ReadonlySet<string>,
  files: StreetFilesRead,
  request: (key: string) => void,
): SpotMatch[] | null {
  const byId = new Map<string, SearchStreet>();
  let isReading = false;
  for (const key of neededKeys(query, keys)) {
    const streets = files.get(key);
    if (streets === undefined) {
      request(key);
      isReading = true;
    } else if (streets !== 'failed') {
      // A street kept in two of the files read is one street.
      for (const street of streets) byId.set(street.spot.id, street);
    }
  }
  return isReading ? null : searchStreets(streetQueryForms(query), [...byId.values()], from);
}
