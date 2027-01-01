import type { ReportChannel } from '../../../src/shared/config/report-channel';
import type { UsageNote } from '../../../src/shared/lib/usage-note-schema';

/** One row of the usage counts' Analytics Engine dataset, as `writeDataPoint` takes it. */
export interface CountPoint {
  indexes: [string];
  blobs: string[];
  doubles: number[];
}

/**
 * A usage note as a data point. The queries read the columns by their place (`.scratch/kpi/spec.md`,
 * "A row"), so a new one goes at the end. The source is the index, which Analytics Engine samples
 * by: a flood on one source is never sampled out of the other.
 */
export function countPoint(channel: ReportChannel, note: UsageNote): CountPoint {
  return {
    indexes: [note.source],
    blobs: [channel, note.source, note.day, note.version, note.mapLoad ?? '', note.firstDay ?? ''],
    doubles: [
      note.opens,
      note.opensOffline ?? 0,
      note.trips,
      note.tripsShort,
      note.searches,
      note.searchesNone,
      note.nearEmpty,
      note.refused ?? 0,
      note.isStale ? 1 : 0,
      note.isWeekFirst ? 1 : 0,
    ],
  };
}
