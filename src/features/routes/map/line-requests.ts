import type { LineStringGeoJSON } from '../model/routes';
import { RefusedRead } from '../published/refused';

/** The directions whose full line has been asked for, and those whose read failed. */
export interface LineBooks {
  requested: Set<string>;
  failed: Set<string>;
}

/**
 * Asks for a direction's full line and keeps the answer, for the load of the routes it was asked
 * under only. `isCurrent` says, when the answer comes, whether that load is still the latest. A
 * reload clears the lines and these books: an answer to the load before it must neither put its
 * line back on the map nor mark the new load's own request as failed.
 *
 * One the server refused for now (a 429) is not failed: it stays asked, so nothing asks for it
 * meanwhile, and is asked for again once the wait is over.
 */
export function requestLine(
  id: string,
  loadLine: (id: string) => Promise<LineStringGeoJSON | null>,
  books: LineBooks,
  isCurrent: () => boolean,
  keep: (line: LineStringGeoJSON) => void,
): void {
  books.requested.add(id);
  books.failed.delete(id);
  loadLine(id).then(
    (line) => {
      if (line && isCurrent()) keep(line);
    },
    (error: unknown) => {
      if (!isCurrent()) return;
      if (error instanceof RefusedRead) {
        setTimeout(() => {
          if (isCurrent()) requestLine(id, loadLine, books, isCurrent, keep);
        }, error.waitMs);
        return;
      }
      books.requested.delete(id);
      books.failed.add(id);
    },
  );
}
