import * as z from 'zod/mini';

/**
 * What is kept about the drawing beside it: when it was last changed and the tool in hand. Its own
 * key, because the drawing's shape is a contract (draft.ts); one kept without it still opens.
 */
const DRAFT_ABOUT_KEY = 'para.draft.about.v1';

const draftAboutSchema = z.object({
  savedAt: z.number(),
  tool: z.enum(['move', 'snap', 'draw']),
});
export type DraftAbout = z.infer<typeof draftAboutSchema>;

/** What was kept about the drawing on this device; null when there is none, or it is unreadable. */
export function readDraftAbout(): DraftAbout | null {
  try {
    const raw = localStorage.getItem(DRAFT_ABOUT_KEY);
    const about = raw && z.safeParse(draftAboutSchema, JSON.parse(raw));
    return about && about.success ? about.data : null;
  } catch {
    return null;
  }
}

const MINUTE_MS = 60_000;

/** How long ago the drawing was last changed: "a minute ago", "5 minutes ago", "2 days ago". */
export function changedAgo(savedAt: number, now: number): string {
  const minutes = Math.floor((now - savedAt) / MINUTE_MS);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes === 1 ? 'a minute ago' : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? 'an hour ago' : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'a day ago' : `${days} days ago`;
}

/** Kept with each write of the drawing. */
export function keepDraftAbout(about: DraftAbout): void {
  localStorage.setItem(DRAFT_ABOUT_KEY, JSON.stringify(about));
}

/** Gone with the drawing. */
export function clearDraftAbout(): void {
  localStorage.removeItem(DRAFT_ABOUT_KEY);
}
