import type { BrowserFamily } from './browser-family';
import { errorFingerprint } from './error-fingerprint';
import type { ReportChannel } from '../../../src/shared/config/report-channel';
import type { ErrorNote } from '../../../src/shared/lib/error-report-schema';

/** One row of the Analytics Engine dataset, as `writeDataPoint` takes it. */
export interface ErrorPoint {
  indexes: [string];
  blobs: string[];
  doubles: number[];
}

/** The kinds the graphics family is kept for, and the ones the browser's zoom is. */
const MAP_KINDS: readonly string[] = ['webgl-none', 'map-style', 'webgl-lost', 'map-timeout'];
const ZOOM_KINDS: readonly string[] = ['webgl-lost', 'map-timeout'];

/**
 * A note as a data point. The queries read the columns by their place (`blob1` is the channel), so
 * a new one goes at the end. The fingerprint is the index, which Analytics Engine samples by: a flood
 * of one error is sampled, and a rare one never is.
 */
export async function errorPoint(
  channel: ReportChannel,
  note: ErrorNote,
  family: BrowserFamily,
): Promise<ErrorPoint> {
  const { device } = note;
  return {
    indexes: [await errorFingerprint(note)],
    blobs: [
      channel,
      note.page,
      note.kind,
      note.name,
      note.message,
      note.stack ?? '',
      note.build,
      family.browser,
      family.browserMajor,
      family.os,
      family.osMajor,
      device.pixelRatio,
      device.pointer,
      device.memory,
      MAP_KINDS.includes(note.kind) ? device.gpu : '',
      device.isInstalled ? 'installed' : 'tab',
      device.zoomed && ZOOM_KINDS.includes(note.kind) ? 'yes' : '',
    ],
    doubles: [note.count, note.firstAfterS],
  };
}
