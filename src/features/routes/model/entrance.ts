import type { EntryPoint } from './hotspot-schema';

/**
 * A station's entrance: its line, and the way it serves. Only the pairs that exist: LRT-1 and MRT-3
 * run north and south, LRT-2 east and west, and the ferry's (PRFS) always serves both ways.
 */
export type Entrance =
  | { line: 'LRT-1' | 'MRT-3'; way: 'Northbound' | 'Southbound' | 'Both' }
  | { line: 'LRT-2'; way: 'Eastbound' | 'Westbound' | 'Both' }
  | { line: 'PRFS'; way: 'Both' };

/** The entrance an entry point of `line`'s station is; null for a pair that does not exist. */
export function entranceOf(
  line: string | null | undefined,
  bound: EntryPoint['bound'],
): Entrance | null {
  switch (line) {
    case 'LRT-1':
    case 'MRT-3':
      return bound === 'Eastbound' || bound === 'Westbound' ? null : { line, way: bound };
    case 'LRT-2':
      return bound === 'Northbound' || bound === 'Southbound' ? null : { line, way: bound };
    case 'PRFS':
      return bound === 'Both' ? { line, way: bound } : null;
    default:
      return null;
  }
}

/** An entrance in full words, for its sign's accessible name. */
export function entranceName({ line, way }: Entrance): string {
  if (line === 'PRFS') return 'Ferry station entrance';
  return way === 'Both' ? 'Entrance for both ways' : `${way} entrance`;
}
