import type { ReleaseNotes } from './whats-new-schema';

export interface ChangelogVersion {
  notes: ReleaseNotes;
  /** The release this build shipped as its newest: the one the commuter is running. */
  isYours: boolean;
}

const hasChanges = (notes: ReleaseNotes): boolean =>
  [notes.fixes, notes.updates, notes.changes].some((changes) => (changes ?? []).length > 0);

/**
 * The changelog page's versions: newest first, whatever order the file came in, and a release
 * with nothing in it left off, as the update card leaves it. `yourRelease` is the newest release
 * this build shipped with (__PARA_NOTES_RELEASE__): the commuter's own. A newer one above it is a
 * version still waiting. By release, not by date: two releases can share a day.
 */
export function changelogVersions(
  releases: readonly ReleaseNotes[],
  yourRelease: string,
): ChangelogVersion[] {
  // `filter` makes a new list, so the sort never reorders the store's own.
  return releases
    .filter(hasChanges)
    .sort((newer, older) => older.release.localeCompare(newer.release))
    .map((notes) => ({ notes, isYours: notes.release === yourRelease }));
}
