import { askMapFile } from './ask-map-file';
import type { Index } from './index-schema';
import { MAP_FILE_SCHEMA, MAP_FILE_URL, SERVED_FROM_HEADER, STORED_OLD } from './map-file';
import { parseIndex, type ReadIndex } from './parse-index';
import type { Direction } from '../model/direction-schema';

/**
 * The published index, fetched, validated and shared: the public map's one
 * read of its data (ADR 0001; the contract is map-file.ts, the shape
 * index-schema.ts). Fetched once per page; a failure is not cached,
 * so a reload can try again. `no-cache` asks the server whether the file
 * changed rather than trusting a stale copy: the answer is a cheap 304 when
 * it has not. With no answer and no copy of this file in store, the copy an
 * older version of the app stored is shown, marked stale. The first load
 * reads the request index.html made (ask-map-file.ts).
 */

let inFlight: Promise<Index> | null = null;
let stale = false;
/** How the last load ended, once it has: its index, or null for a failure; null while it is on its way (openingDirections). */
let settled: { file: Index | null } | null = null;
/**
 * This load's read of the copy kept of MAP_FILE_URL (openingDirections), its text beside it. A
 * network's answer of the same text is that copy: read once, not a second time. Dropped as the
 * load ends.
 */
let keptRead: { text: string; file: ReadIndex } | null = null;

/**
 * The copy the worker kept of the index itself, else the newest older one.
 * The worker falls back to its copy only when the network fails or takes over
 * 3 s (scripts/node/offline-worker-caches.ts, the map-file rule): a server's
 * 500 is an answer, and comes to the page as one.
 */
async function storedCopy(stop?: () => boolean): Promise<Index | null> {
  return (await readKept()) ?? (stop?.() ? null : await storedOldCopy(STORED_OLD, stop));
}

/**
 * This load's read of the copy kept of MAP_FILE_URL, shared by whoever asks first (indexToDraw,
 * openingDirections, a failed answer), and not parsed once the network has answered.
 */
let keptOfThisPath: Promise<Index | null> | null = null;
export const readKept = () =>
  (keptOfThisPath ??= storedOldCopy(
    [{ url: MAP_FILE_URL, schema: MAP_FILE_SCHEMA }],
    () => settled !== null,
  ).catch(() => null));

/**
 * Where a copy kept from an earlier visit is read: a map file's text by its path, or null when
 * none is kept or it cannot be read. The web gives its pages the browser's Cache Storage
 * (routes/map/map-file-store.ts, the worker's MAP_FILE_CACHE); the commuter app (ADR 0008) gives
 * its own. Until one is given there is no copy: the network's answer only.
 */
export type MapFileStore = (url: string) => Promise<string | null>;

let readStored: MapFileStore = async () => null;

/** The page's or the app's store of earlier copies, given once as it starts. */
export function setMapFileStore(store: MapFileStore): void {
  readStored = store;
}

/**
 * The newest older copy the worker kept, if any (STORED_OLD). A copy that does not read is passed
 * over; none is read once `stop` says it is no longer wanted.
 */
async function storedOldCopy(
  candidates: readonly { url: string; schema: number }[],
  stop: () => boolean = () => false,
): Promise<Index | null> {
  for (const { url, schema } of candidates) {
    const text = await readStored(url).catch(() => null);
    if (text === null) continue;
    if (stop()) return null;
    try {
      const file = parseIndex(JSON.parse(text), url, schema);
      if (url === MAP_FILE_URL) keptRead = { text, file };
      return file;
    } catch {
      continue;
    }
  }
  return null;
}

/** The published index, fetched once per page and shared by both hooks. */
export function fetchIndex(): Promise<Index> {
  if (inFlight) return inFlight;
  settled = null;
  inFlight = askMapFile()
    .then(
      async ({ res, json, text }) => {
        // The server answered, but not with the map — an error, or the
        // page itself, 200, which the host sends for a file it does not
        // have (wrangler.jsonc): the stored copy, marked stale.
        const kept = async (why: string) => {
          const copy = await storedCopy();
          if (!copy) throw new Error(`${MAP_FILE_URL}: ${why}`);
          stale = true;
          return copy;
        };
        if (!res.ok) return kept(`HTTP ${res.status}`);
        // A return visit's answer is most often the very copy just read (openingDirections,
        // index-to-draw.ts). Compared once the answer's text is in: on a weak signal the copy is
        // read while the body still comes.
        const body = await text().catch(() => null);
        const copy = keptRead;
        if (copy && body === copy.text) {
          stale = res.headers.get(SERVED_FROM_HEADER) === 'cache';
          return copy.file;
        }
        let raw: unknown;
        try {
          raw = await json();
        } catch {
          return kept('not JSON');
        }
        stale = res.headers.get(SERVED_FROM_HEADER) === 'cache';
        // A file that reads but is not this app's (too new, another shape,
        // no direction it can read) is said as it is: the banner's Reload is
        // the answer to that, never a stored copy in its place. A row it
        // cannot read is left out and the rest of the map kept.
        return parseIndex(raw, MAP_FILE_URL, MAP_FILE_SCHEMA, 'skip');
      },
      async (e: unknown) => {
        // No network. On the web the worker has already answered with its copy of this path when
        // it had one, so this is an update made offline: an older path's copy. An app with no
        // worker (the commuter app's store) may hold this path's copy itself, so it is asked first.
        const old = await storedCopy();
        if (!old) throw e;
        stale = true;
        return old;
      },
    )
    .then(
      (file) => {
        settled = { file };
        keptRead = null;
        keptOfThisPath = null;
        return file;
      },
      (e: unknown) => {
        inFlight = null;
        settled = { file: null };
        keptRead = null;
        keptOfThisPath = null;
        throw e;
      },
    );
  return inFlight;
}

/**
 * The directions the public map opens framed on (MapView's `openOn`), asked
 * as the map is about to be made: the index's, when its load has ended by
 * then; the copy the worker kept on an earlier visit when it has not
 * (storedCopy, read only then: it costs a parse of the whole file), unless
 * the file comes while it is read; and with no copy kept, the file once it
 * comes. MapView waits for it no more than a second (OPENING_WAIT_MS), and
 * opens without it, the routes framed as they come, as it does after a load
 * that failed. Without that wait the map is made at its fixed centre at zoom
 * 11, and fetches that view's tiles only for the routes' fit to throw them
 * away (MapView, `openOn`). The public map draws its routes from that copy
 * too (index-to-draw.ts), and frames them once: a newer file brought after
 * it takes its place where the camera already is.
 */
export async function openingDirections(): Promise<Direction[] | null> {
  // The load's end as it is now: undefined while it is on its way.
  const ended = () => (settled ? (settled.file?.directions ?? null) : undefined);
  const now = ended();
  if (now !== undefined) return now;
  // Not read at all once the load has ended: the file is what the map opens on.
  const copy = await storedCopy(() => ended() !== undefined).catch(() => null);
  const since = ended();
  if (since !== undefined) return since;
  if (copy) return copy.directions;
  return inFlight
    ? inFlight.then(
        (file) => file.directions,
        () => null,
      )
    : null;
}

/** Whether this load has ended: answered, or failed (index-to-draw.ts). */
export const hasAnswered = () => settled !== null;

/** True when the last load was answered from a stored copy rather than the network. Meaningful once `fetchIndex()` has resolved. */
export const indexIsStale = () => stale;
