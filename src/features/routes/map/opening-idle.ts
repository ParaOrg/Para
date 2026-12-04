/**
 * The public map's first 'idle': its opening view drawn, streets and all, with nothing more on
 * its way. MapView marks it (map-view.tsx) on the map that opens on the routes; the studio's map
 * marks nothing.
 *
 * Work a first visit can leave until then waits for it, so that it does not share a weak signal
 * with the opening's tiles, sprite and glyphs: the offline worker's install and its precache
 * (src/features/published-map/pwa.ts). On Slow 4G those took about 160 kB of the link while the
 * tiles came in (.scratch/commuter-load/report.md, fix 3).
 */
export function openingIdleSignal() {
  let isIdle = false;
  const waiting: (() => void)[] = [];
  return {
    /** The opening has gone idle: everything waiting runs now, once. */
    mark(): void {
      if (isIdle) return;
      isIdle = true;
      for (const then of waiting.splice(0)) then();
    },
    /** Runs `then` once the opening has gone idle: at once if it already has. */
    after(then: () => void): void {
      if (isIdle) then();
      else waiting.push(then);
    },
  };
}

const signal = openingIdleSignal();
export const markOpeningIdle = signal.mark;
export const afterOpeningIdle = signal.after;
