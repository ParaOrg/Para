import { fetchIndex, hasAnswered, indexIsStale, readKept } from './fetch-index';
import type { Index } from './index-schema';

/**
 * What the public map draws of the published index, and when: on a return visit the copy kept
 * from the last visit at once, the network's answer after it (fetch-index.ts loads both). The
 * contributor page reads fetchIndex itself, the network's answer, as before.
 */

/** The copy drawn before the network answered, on a return visit (indexToDraw); null otherwise. */
let drawn: Index | null = null;
/** indexToDraw's answer for the load `of`. */
let toDraw: { of: Promise<Index>; index: Promise<Index> } | null = null;
/** What changed since indexToDraw() answered with the copy drawn: the file itself, or its age. */
export type IndexUpdate = 'file' | 'age';
const updates = new Set<(update: IndexUpdate) => void>();
const tell = (update: IndexUpdate) => updates.forEach((listener) => listener(update));

/**
 * Told when what indexToDraw() answered has changed since: `file` when the network brought a
 * newer file than the copy drawn, or none this app can read (load again to read it); `age` when it
 * gave nothing but that copy (indexIsStale). Returns the unsubscribe.
 */
export function onIndexUpdate(listener: (update: IndexUpdate) => void): () => void {
  updates.add(listener);
  return () => void updates.delete(listener);
}

/**
 * The index the public map draws now. A return visit does not wait for the network: the copy kept
 * from the last visit is drawn as soon as it is read, unless the answer comes first, and the load
 * (fetchIndex) goes on. What it then answers comes through onIndexUpdate. A first visit, with
 * nothing kept, waits for the answer, as fetchIndex does.
 */
export function indexToDraw(): Promise<Index> {
  const answered = fetchIndex();
  if (toDraw?.of === answered) return toDraw.index;
  drawn = null;
  const index = new Promise<Index>((resolve, reject) => {
    answered.then(resolve, reject);
    void readKept().then((copy) => {
      if (!copy || hasAnswered()) return;
      drawn = copy;
      resolve(copy);
    });
  });
  toDraw = { of: answered, index };
  answered.then(
    (file) => {
      if (!drawn) return;
      if (file !== drawn) {
        toDraw = { of: answered, index: answered };
        tell('file');
      } else if (indexIsStale()) tell('age');
    },
    () => drawn && tell('file'),
  );
  return index;
}

/** Loaders in the shape the two hooks take. Module-level, so they never change between renders. */
export const loadDirectionsFromFile = () => indexToDraw().then((f) => f.directions);
export const loadHotspotsFromFile = () =>
  indexToDraw().then((f) => ({ hotspots: f.hotspots, links: f.links }));
