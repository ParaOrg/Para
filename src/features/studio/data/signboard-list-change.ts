/**
 * One change to the ordered list of files a direction shows. It says what to do to the list, not
 * what the list becomes, so it holds on whatever the draft lists by the time it is saved. Made
 * twice, it is as if made once: a change on its way is drawn over a list that may have it already.
 */
export type SignboardListChange =
  /** Shows a signboard, last, unless the list has any of its files. */
  | { kind: 'on'; fileName: string; fileNames: readonly string[] }
  /** Takes every file of a signboard off. */
  | { kind: 'off'; fileNames: readonly string[] }
  /** Puts a signboard's files before another's first file, or last with none. */
  | { kind: 'move'; fileNames: readonly string[]; before: string | null };

/** `listed` with the change made. */
export function withSignboardChange(
  listed: readonly string[],
  change: SignboardListChange,
): string[] {
  const isItsOwn = (name: string) => change.fileNames.includes(name);
  const others = listed.filter((name) => !isItsOwn(name));
  if (change.kind === 'off') return others;
  if (change.kind === 'on')
    return listed.some(isItsOwn) ? [...listed] : [...listed, change.fileName];
  const at = change.before === null ? -1 : others.indexOf(change.before);
  const place = at < 0 ? others.length : at;
  return [...others.slice(0, place), ...listed.filter(isItsOwn), ...others.slice(place)];
}
