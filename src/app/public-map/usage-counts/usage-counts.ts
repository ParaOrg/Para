import { countChannelOf } from '@/shared/config/report-channel';

import { mapLoadWhenDrawn, mapLoadWhenLeft, type MapLoad } from './map-load-size';
import { keepUsageChoice, usageChoice } from './usage-choice';
import { nothing, type UsageCounts } from './visit-counts';
import { isInStudio } from '../studio-frame';

/**
 * The public map's anonymous usage counts (docs/adr/0024): this visit's numbers, kept in the page's
 * memory until it is hidden or closed, when the sender (usage-count-sender.ts, fetched once the page
 * is idle) makes them a note. What it is told is always that something happened, never which trip,
 * word or place: every way in is a function below, and none takes more than a yes or no.
 *
 * Nothing is counted in development, on a host with no channel (countChannelOf), in the studio's
 * Public map panel, where the browser
 * asks sites not to track, or once the commuter turned it off (usage-choice.ts).
 */

interface UsageCountSender {
  sendCounts: (counts: UsageCounts) => void;
}

type CountName = 'trips' | 'tripsShort' | 'nearEmpty';

/** The most one visit counts of anything (usage-note-schema.ts). */
const VISIT_MAX = 20;
/** How long after the page has loaded the sender is fetched, where the browser can't say it is idle. */
const IDLE_MS = 2000;

const canCount =
  !import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  countChannelOf(window.location.hostname) !== null &&
  !isInStudio();
/** All this visit counted, sent or not: what VISIT_MAX holds. */
const visit = nothing();
let unsent = nothing();
/** The map's load has its one answer, or has none to give: a page opened out of sight draws late. */
let isMapSettled = typeof document !== 'undefined' && document.visibilityState === 'hidden';
let send: UsageCountSender['sendCounts'] | null = null;
let fetchSender: (() => void) | null = null;
const leavers = new Set<(isClosing: boolean) => void>();

const isOn = (): boolean => canCount && usageChoice() === 'on';

/** The switch turned: off drops what waits, and on starts from nothing. */
export function chooseUsageCounts(choice: 'on' | 'off'): void {
  unsent = nothing();
  keepUsageChoice(choice);
  if (document.readyState === 'complete') fetchSender?.();
}

function add(name: CountName): void {
  if (!isOn() || visit[name] >= VISIT_MAX) return;
  visit[name] += 1;
  unsent[name] += 1;
}

/** A trip looked up: 2 seconds on the screen. */
export const countTrip = (): void => add('trips');
/** A trip closed sooner, or before it was drawn. */
export const countTripShort = (): void => add('tripsShort');
/** No route near the commuter's own place. */
export const countNearEmpty = (): void => add('nearEmpty');

/** A search made. Both numbers stop together at the ceiling, so their share stays true. */
export function countSearch(hasFound: boolean): void {
  if (!isOn() || visit.searches >= VISIT_MAX) return;
  for (const counts of [visit, unsent]) {
    counts.searches += 1;
    if (!hasFound) counts.searchesNone += 1;
  }
}

function settleMapLoad(mapLoad: MapLoad | null): void {
  if (isMapSettled) return;
  isMapSettled = true;
  if (isOn()) unsent.mapLoad = mapLoad;
}

/** The routes are on the map: how long the page took to draw them. */
export const countMapDrawn = (): void => settleMapLoad(mapLoadWhenDrawn(performance.now()));

/**
 * Hears the page being left, before its note is made: `isClosing` once it is closed, not only
 * hidden. Returns what stops it.
 */
export function onLeave(run: (isClosing: boolean) => void): () => void {
  leavers.add(run);
  return () => void leavers.delete(run);
}

function leave(isClosing: boolean): void {
  leavers.forEach((run) => run(isClosing));
  settleMapLoad(mapLoadWhenLeft(performance.now()));
  const isCounting = isOn();
  if (isCounting && !send) return;
  if (isCounting) send?.(unsent);
  unsent = nothing();
}

/**
 * A sender that can't be fetched is not worth an error report: stopped before the reporter hears it
 * (error-reports.ts). Safari's error names no file, so there it is reported as any lost chunk.
 */
function keepLossQuiet(event: VitePreloadErrorEvent): void {
  if (event.payload.message.includes('usage-count-sender')) event.stopImmediatePropagation();
}

/** Starts this page's counts. Only the public map calls it: no other page sends any. */
export function startUsageCounts(
  loadSender: () => Promise<UsageCountSender> = () => import('./usage-count-sender'),
): void {
  if (!canCount || usageChoice() === 'refused') return;
  const leaveIfHidden = () => {
    if (document.visibilityState === 'hidden') leave(false);
  };
  let isFetching = false;
  fetchSender = () => {
    if (isFetching || !isOn()) return;
    isFetching = true;
    loadSender().then(
      (sender) => {
        send = sender.sendCounts;
        leaveIfHidden();
      },
      () => {
        // No sender, no note: this visit isn't counted, and the map is none the worse.
      },
    );
  };
  window.addEventListener('vite:preloadError', keepLossQuiet, { capture: true });
  document.addEventListener('visibilitychange', leaveIfHidden);
  window.addEventListener('pagehide', () => leave(true));
  const fetchNow = fetchSender;
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(fetchNow);
    else setTimeout(fetchNow, IDLE_MS);
  });
}
