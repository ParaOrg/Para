import { CAROUSEL_LINE } from '@/features/routes/model/busway';
import type { HotspotKind, HotspotRow } from '@/features/routes/model/hotspots';

/**
 * A station made from its outline on OpenStreetMap, whose import says so in the note
 * (scripts/import/mrt7-stations.mjs). No form shows the note, so an editor's save keeps it.
 */
const STATION_NOTE = /^OpenStreetMap (way|relation)\/\d+/;

/**
 * Whether the box is a station of a line not running yet, MRT-7: made by the station import, with
 * no line named, since the database takes only the lines that run.
 */
export const isPlannedStation = (saved: Pick<HotspotRow, 'line' | 'note'> | null): boolean =>
  !!saved && !saved.line && STATION_NOTE.test(saved.note ?? '');

/**
 * Whether an editor may give the box a bound (ADR 0021): a hintuan, an EDSA Carousel station too,
 * but no train's or ferry's station, which serves both ways, nor one a train is to stop at. A
 * terminal is offered none: off a loop its links are the editor's ticks, which no bound changes.
 */
export function takesBound(
  kind: HotspotKind,
  line: string | null,
  saved: Pick<HotspotRow, 'line' | 'note'> | null,
): boolean {
  if (kind !== 'hintuan' || isPlannedStation(saved)) return false;
  return line === null || line === CAROUSEL_LINE;
}
