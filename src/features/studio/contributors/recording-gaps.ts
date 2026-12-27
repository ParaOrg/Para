import { MAX_INTERPOLATION_GAP_MS } from './mark-placement';
import type { Contribution } from '../data/contributions-read';
import type { TrailPoint } from '../data/point-batches';

/** A phone counts its lost seconds whole. */
const ROUNDING_MS = 1000;

export interface RecordingGap {
  from: number;
  to: number;
}

/**
 * Where a recording has no fix for longer than one is guessed across, in time order. The phone
 * sends how long it lost its place in all, and not when: the longest breaks are taken for it until
 * they add up to that. A break left over is the contributor's own pause, which is no gap.
 */
export function gapsOf(
  c: Pick<Contribution, 'startedAt' | 'endedAt' | 'lostSeconds'>,
  trail: readonly TrailPoint[],
): RecordingGap[] {
  if (trail.length === 0) return [];
  const times = [c.startedAt, ...trail.map(({ time }) => time), c.endedAt];
  const breaks = times
    .slice(1)
    .map((to, i) => ({ from: times[i], to }))
    .filter(({ from, to }) => to - from > MAX_INTERPOLATION_GAP_MS)
    .sort((a, b) => b.to - b.from - (a.to - a.from));
  const gaps: RecordingGap[] = [];
  let leftMs = c.lostSeconds * 1000;
  for (const gap of breaks) {
    const ms = gap.to - gap.from;
    if (ms > leftMs + ROUNDING_MS) continue;
    leftMs -= ms;
    gaps.push(gap);
  }
  return gaps.sort((a, b) => a.from - b.from);
}
