/**
 * The row an arrow key goes to in a list of `count` rows, round its ends; null for any other key,
 * or with no rows. `activeIndex` is the row on now, -1 for none.
 */
export function rowStep(key: string, activeIndex: number, count: number): number | null {
  if (count === 0) return null;
  if (key === 'ArrowDown') return (activeIndex + 1) % count;
  if (key === 'ArrowUp') return activeIndex > 0 ? activeIndex - 1 : count - 1;
  return null;
}
