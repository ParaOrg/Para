import * as z from 'zod/mini';

/**
 * public/whats-new.json: what changed for commuters in each release, newest first, in their own
 * words. The hub writes a release's entry with its release notes (docs/agents/release-rhythm.md).
 * The update card shows the newest; the changelog page shows them all. A group with nothing in it
 * is left out of the file and off the screen.
 */
const changeListSchema = z.optional(z.array(z.string().check(z.trim(), z.minLength(1))));

export const releaseNotesSchema = z
  .object({
    /** The day the release reached commuters, as YYYY-MM-DD. */
    date: z.iso.date(),
    fixes: changeListSchema,
    updates: changeListSchema,
    changes: changeListSchema,
  })
  .check(
    z.refine(
      (notes) =>
        [notes.fixes, notes.updates, notes.changes].some((list) => (list ?? []).length > 0),
      'A release lists at least one fix, update or change',
    ),
  );

export const whatsNewSchema = z.object({
  releases: z.array(releaseNotesSchema).check(
    z.refine(
      (releases) =>
        releases.every((notes, i) => {
          const newer = releases[i - 1];
          return newer === undefined || newer.date > notes.date;
        }),
      'Releases go newest first, one entry per day',
    ),
  ),
});

export type ReleaseNotes = z.infer<typeof releaseNotesSchema>;
export type WhatsNew = z.infer<typeof whatsNewSchema>;
