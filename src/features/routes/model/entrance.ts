/**
 * A station's entrance: its line, and the way it serves. Only the pairs that exist: LRT-1 and MRT-3
 * run north and south, LRT-2 east and west, and the ferry's (PRFS) always serves both ways.
 */
export type Entrance =
  | { line: 'LRT-1' | 'MRT-3'; way: 'Northbound' | 'Southbound' | 'Both' }
  | { line: 'LRT-2'; way: 'Eastbound' | 'Westbound' | 'Both' }
  | { line: 'PRFS'; way: 'Both' };

/** An entrance in full words, for its sign's accessible name. */
export function entranceName({ line, way }: Entrance): string {
  if (line === 'PRFS') return 'Ferry station entrance';
  return way === 'Both' ? 'Entrance for both ways' : `${way} entrance`;
}
