import type { Segment, StreetRun } from '@/shared/utils/geo';

/** Streets followed for less than this are left out of the street list. */
export const MIN_STREET_M = 25;

/**
 * A routed segment's street runs. Stored with the line and read back as it comes: each run is
 * checked, not trusted, and one that is not `{ name, metres }` is left out.
 */
export function runsOf(segment: Segment | undefined): StreetRun[] {
  const stored: unknown = segment?.streets;
  if (!Array.isArray(stored)) return [];
  return stored.flatMap((run: unknown) => {
    if (!run || typeof run !== 'object') return [];
    const name = 'name' in run ? run.name : undefined;
    const metres = 'metres' in run ? run.metres : undefined;
    const isRun = typeof name === 'string' && typeof metres === 'number' && Number.isFinite(metres);
    return isRun ? [{ name, metres }] : [];
  });
}

/**
 * The streets a whole route follows, for the save panel: named runs of at
 * least MIN_STREET_M, in order, with a street that runs across a join named
 * once. `missing` counts routed segments with no streets recorded (saved
 * before they were, until routed again); `straight` counts freehand segments,
 * which follow no street.
 */
export function routeStreets(segments: Segment[]): {
  names: string[];
  missing: number;
  straight: number;
} {
  const runs: StreetRun[] = [];
  let missing = 0;
  let straight = 0;
  for (const s of segments) {
    if (!s) continue;
    if (s.snap !== 'snapped') {
      straight++;
      continue;
    }
    if (!Array.isArray(s.streets)) {
      missing++;
      continue;
    }
    for (const { name, metres } of runsOf(s)) {
      const last = runs[runs.length - 1];
      if (last && last.name === name) last.metres += metres;
      else runs.push({ name, metres });
    }
  }
  const names: string[] = [];
  for (const r of runs) {
    if (r.name && r.metres >= MIN_STREET_M && names[names.length - 1] !== r.name)
      names.push(r.name);
  }
  return { names, missing, straight };
}
