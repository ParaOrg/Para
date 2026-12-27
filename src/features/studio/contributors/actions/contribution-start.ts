import type { LngLat } from '@/shared/utils/geo';
import { simplifyLine } from '@/shared/utils/line-precision';

import type { WayPoint } from '../along-the-way';

/** An upload's line, or a part of it, as a drawing begins from it. */
export interface LineStart {
  kind: 'direction';
  contributionId: string;
  /** The upload's line, thinned to the control points the router is asked for. */
  points: LngLat[];
  startName: string;
  endName: string;
  /** What its contributor rode, as stored; null where they did not say. */
  ride: string | null;
  /** The keys of the stops flagged and the hintos on it (WayPoint), to look at only. */
  marks: readonly string[];
  /** What of the upload does not come along, in words. */
  leftBehind: readonly string[];
}

/** How a contribution enters the Playground. */
export type ContributionStart =
  | LineStart
  | {
      kind: 'hintuan';
      /** The upload whose hinto the box is drawn round. */
      contributionId: string;
      /** The box's first four corners around the hinto. */
      ring: LngLat[];
    };

/** What the upload's phone called its two ends; empty where it gave no name. */
export interface UploadNames {
  start: string;
  end: string;
}

/** What came along with a line drawn from an upload, beside the line itself. */
export interface DrawnFromRecording {
  kind: 'direction';
  /** Null after a reload, which keeps the drawing and nothing that came along with it. */
  names: UploadNames | null;
  ride: string | null;
  /** The stops flagged and the hintos beside the line: none once the upload is not available. */
  marks: readonly WayPoint[];
  leftBehind: readonly string[];
}

/** What the drawing under way came from an upload as, for its form or hint and the record of its use. */
export type ContributionSource = DrawnFromRecording | { kind: 'hintuan' };

/** Most control points the router is asked for at once; the public router refuses long requests. */
const MAX_CONTROL_POINTS = 25;
/** How far the thinned line may stray from the upload's, in metres: within a road's width. */
const THIN_TO_M = 30;
/** Half the side of the box a hinto starts, in metres: a stop's own width, to be reshaped by hand. */
const BOX_HALF_SIDE_M = 20;
const M_PER_DEG_LAT = 111_320;

/** The upload's line as control points: thinned, then spread evenly if still too many. Ends always stay. */
export function controlPointsOf(line: readonly LngLat[]): LngLat[] {
  const thin = simplifyLine(line, THIN_TO_M);
  if (thin.length <= MAX_CONTROL_POINTS) return thin;
  const last = thin.length - 1;
  return Array.from(
    { length: MAX_CONTROL_POINTS },
    (_, i) => thin[Math.round((i * last) / (MAX_CONTROL_POINTS - 1))],
  );
}

/** A small square around a hinto, corners in order. */
export function boxAround([lng, lat]: LngLat): LngLat[] {
  const dLat = BOX_HALF_SIDE_M / M_PER_DEG_LAT;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  return [
    [lng - dLng, lat - dLat],
    [lng + dLng, lat - dLat],
    [lng + dLng, lat + dLat],
    [lng - dLng, lat + dLat],
  ];
}
