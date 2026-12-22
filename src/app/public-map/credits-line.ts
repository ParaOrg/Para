import { mapCredits } from '@/features/routes/map/map-attribution';
import type { MapLoadState } from '@/features/routes/map/map-load-state';
import { FRAMED_SHARE, type Snap } from '@/shared/ui/sheet-gesture';

/** How long the line stays once the map is in sight: the least OpenStreetMap's guidelines ask. */
export const CREDITS_LINE_MS = 5000;

/**
 * The credits the public map opens with, in short: what the map itself is drawn from, the
 * basemap's first and Para's last, with no licence names. From mapCredits, so the words follow
 * the host that draws the basemap; the Map Data Source sheet has them whole, with their links.
 */
export function creditsLine(basemapHost: string): readonly string[] {
  const [para, ...basemap] = mapCredits(basemapHost).flatMap(
    ({ onOpeningLine }) => onOpeningLine ?? [],
  );
  return [...basemap, para];
}

/** What of the page the line's time goes by. */
export interface CreditsLineFacts {
  /** Where the map's opening stands: the map is in sight once its loader goes. */
  mapLoad: MapLoadState;
  /** The map's 'load' is in: from then the layers button, the way to the credits, works. */
  isMapLoaded: boolean;
  /** A page, a dialog or a sheet lies over the line. */
  isCovered: boolean;
  /** A route list, a hotspot's card or a trip is up: its own controls take the line's place. */
  isCardOpen: boolean;
}

/**
 * Where the line's time stands: not begun, counting, waiting for what covers the line to go (and
 * then counting afresh), or over for this visit.
 */
export type CreditsLineTime = 'not-begun' | 'counting' | 'waiting' | 'over';

/**
 * The line's time as the page changes. It begins at the map's 'load' and not before: until then the
 * layers button is off, and the line is the only credit in reach. So a card open by then only holds
 * it back, and one opened once it has begun ends it. With no 'load' at all it never ends.
 */
export function creditsLineTime(
  last: CreditsLineTime,
  { isMapLoaded, isCovered, isCardOpen }: CreditsLineFacts,
): CreditsLineTime {
  if (last === 'over' || !isMapLoaded) return last;
  if (isCardOpen) return last === 'not-begun' ? last : 'over';
  if (isCovered) return last === 'not-begun' ? last : 'waiting';
  return 'counting';
}

/** The opening's states with the map drawn, its loader gone (MapLoadState). */
const IN_SIGHT: readonly MapLoadState[] = ['drawn', 'drawn-slow', 'loaded'];

/** Whether the line is drawn: over a map in sight, its time not over, no card up in its place. */
export function isCreditsLineShown(
  time: CreditsLineTime,
  { mapLoad, isCardOpen }: CreditsLineFacts,
): boolean {
  return IN_SIGHT.includes(mapLoad) && time !== 'over' && !isCardOpen;
}

/** The least of the map over a sheet the line is whole in: its two lines, and 4 over them. */
const LINE_ROOM_PX = 40;

interface FirstSheet {
  /** Its height: a share of the map, or a rest's name. */
  snap: Snap;
  /** Routes near, which the line follows no higher than FRAMED_SHARE; else the explore cards. */
  isDocked: boolean;
  /** The map's height. */
  mapPx: number;
}

/** Whether a phone's first card stands so high that the line is under it. */
export function isUnderFirstSheet({ snap, isDocked, mapPx }: FirstSheet): boolean {
  if (typeof snap !== 'number') return snap === 'full';
  return isDocked ? snap > FRAMED_SHARE : (1 - snap) * mapPx < LINE_ROOM_PX;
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
