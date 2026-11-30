import type { LngLat } from '@/shared/utils/geo';

import type { StopBeyond } from './end-marks';
import type { Hotspot } from './hotspots';
import { rideCut } from './ride';
import type { Direction } from './routes';
import { rowOfBox, type TimelineRow } from './timeline';

/** One row of a trip's timeline placed on the map: its dot's spot, and its name. */
interface RowStop {
  id: string;
  label: string;
  at: LngLat;
}

/**
 * Where each hintuan row of a trip sits on the map — the dots along every lit
 * route, a jeepney's as a train's (the owner's call): on the line, at the
 * middle of the stretch past the row's last box, where the picked circle pops
 * (rideCut's `at`), so a pick replaces the dot in its own spot. A row whose
 * box the line misses sits at its hotspot's own point, as its pin does
 * (useRideTo's pinAt). Each row cuts the line once more here: a trip's
 * twenty-five rows walk a line of a few thousand points a few times each —
 * twice as a trip opens, on its overview and then its full line, and again as
 * the studio reloads its hotspots (StationLabels memoises it) — tens of
 * milliseconds on a cheap phone, which is nothing beside drawing them.
 */
export function rowStops(
  v: Direction,
  hotspots: readonly Hotspot[],
  rows: readonly TimelineRow[],
): RowStop[] {
  return rows.flatMap((row) => {
    const at =
      rideCut(v, hotspots, row.id)?.at ?? hotspots.find((s) => s.id === row.id)?.point.coordinates;
    return at ? [{ id: row.id, label: row.label, at }] : [];
  });
}

/** The card's rows past a trip's ends (EndsTimeline's `before` and `after`). */
export interface RowsBeyond {
  before: readonly TimelineRow[];
  after: readonly TimelineRow[];
}

/** The card's row a stop past an end is: the row of the first of its boxes that is one, or null. */
export function rowBeyond(
  stop: StopBeyond,
  rows: RowsBeyond,
  hotspots: readonly Hotspot[],
): string | null {
  const all = [...rows.before, ...rows.after];
  for (const id of stop.boxIds) {
    const box = hotspots.find((h) => h.id === id);
    const row = box && rowOfBox(box, all, hotspots);
    if (row) return row;
  }
  return null;
}
