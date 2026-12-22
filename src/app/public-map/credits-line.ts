import { mapCredits } from '@/features/routes/map/map-attribution';

/** How long the line stays once the map is in sight: the least OpenStreetMap's guidelines ask. */
export const CREDITS_LINE_MS = 5000;

/**
 * The credits the public map opens with, in short: what the map itself is drawn from, the
 * basemap's first and Para's last, with no licence names. From mapCredits, so the words follow
 * the host that draws the basemap; the Map Data Source sheet has them whole, with their links.
 */
export function creditsLine(basemapHost: string): readonly string[] {
  const [para, ...basemap] = mapCredits(basemapHost)
    .filter((credit) => credit.isOnOpeningLine)
    .map(({ title }) => title.replace(/ · .*/, ''));
  return [...basemap, para];
}

/** What watching asks of the map: a move the commuter makes carries the event that made it. */
export interface MovingMap {
  on(type: 'movestart', listener: (e: { originalEvent?: unknown }) => void): unknown;
  off(type: 'movestart', listener: (e: { originalEvent?: unknown }) => void): unknown;
}

interface CreditsLineWatch {
  map: MovingMap;
  page: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;
}

/**
 * Runs `onOver` once, when the line has had its time: CREDITS_LINE_MS in sight, counted afresh
 * each time the page comes back from hidden, or the commuter moving the map, never the app's own
 * camera. Returns the cancel.
 */
export function watchCreditsLine(onOver: () => void, { map, page }: CreditsLineWatch): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const count = () => {
    clearTimeout(timer);
    if (!page.hidden) timer = setTimeout(end, CREDITS_LINE_MS);
  };
  const handleMoveStart = (e: { originalEvent?: unknown }) => {
    if (e.originalEvent) end();
  };
  function stop() {
    clearTimeout(timer);
    map.off('movestart', handleMoveStart);
    page.removeEventListener('visibilitychange', count);
  }
  function end() {
    stop();
    onOver();
  }
  map.on('movestart', handleMoveStart);
  page.addEventListener('visibilitychange', count);
  count();
  return stop;
}
