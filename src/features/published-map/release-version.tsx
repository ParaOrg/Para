import type { ChangelogVersion } from './changelog-versions';
import { releaseMoment } from './release-day';
import { ReleaseNotesList } from './release-notes-list';

interface ReleaseVersionProps {
  version: ChangelogVersion;
}

/**
 * One version on the changelog page (Figma "Proposal: Update dialog", 5097:3312): its day and
 * time as an h2 (a day can have several releases), so a screen reader moves version to version by heading, with "Your version" in it on the one
 * this build is; then its changes in their groups, as the update card lists them.
 */
export function ReleaseVersion({ version }: ReleaseVersionProps) {
  const { notes, isYours } = version;
  return (
    <section className="flex flex-col gap-3 border-t border-stroke-light py-5">
      <h2 className="flex flex-wrap items-center gap-2 text-base-lower/6 font-semibold text-text-primary">
        {releaseMoment(notes.date, notes.time)}
        {isYours && (
          <>
            {/* Read as "11 Dec 2026, 2:08 PM, Your version", not run together; out of the row's flow. */}
            <span className="sr-only">, </span>
            <span className="rounded-full bg-bg-fill-secondary px-2 py-0.5 text-xs/4 font-medium text-text-secondary">
              Your version
            </span>
          </>
        )}
      </h2>
      <ReleaseNotesList notes={notes} />
    </section>
  );
}
