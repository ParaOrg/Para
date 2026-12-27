import * as z from 'zod/mini';

/**
 * public/whats-new.json: what changed for commuters in each release, newest first, in their own
 * words. The hub writes a release's entry with its release notes (docs/agents/release-rhythm.md).
 * The update card shows the newest; the changelog page shows them all. A group with nothing in it
 * is left out of the file and off the screen.
 *
 * Only the checks the public page's zod chunk already carries (a refine or an ISO date would add
 * to it). The file's own rules, newest first and something in every release, are the unit
 * check's (tests/unit/whats-new-test.mjs). Builds before `release` and `time` came read the file
 * with no such keys; zod drops a key its schema does not name, so they still read it.
 */
const changeListSchema = z.optional(z.array(z.string().check(z.regex(/\S/))));

export const releaseNotesSchema = z.object({
  /**
   * The release, by its summary's name in .scratch/releases/: its day, and a letter for a second
   * or third release that day (2026-12-15b). Names order as their releases do, as plain strings,
   * so this, not the date, says which release is newer and which one a build is.
   */
  release: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}[a-z]?$/)),
  /** The day the release reached commuters, as YYYY-MM-DD: what the screens show. */
  date: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
  /**
   * The time of day it reached them, Manila time (UTC+8, as `date` is), 24-hour "HH:MM": shown
   * beside the date, so a day's releases read apart. Never compared: `release` orders them.
   */
  time: z.string().check(z.regex(/^\d{2}:\d{2}$/)),
  fixes: changeListSchema,
  updates: changeListSchema,
  changes: changeListSchema,
});

export const whatsNewSchema = z.object({ releases: z.array(releaseNotesSchema) });

export type ReleaseNotes = z.infer<typeof releaseNotesSchema>;
export type WhatsNew = z.infer<typeof whatsNewSchema>;
