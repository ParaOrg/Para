import { SessionLoading } from '@/features/studio';
import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

const loadWorkshopRoom = retryingImport(() => import('./workshop-room'));

/**
 * The workshop, with the map and every tool, apart from the door: signing in needs none of it.
 * Fetched as the studio opens (preloadWorkshopRoom), so it is mostly here by the time an editor
 * is through. Until it is, the screen is the one a saved session is looked up behind.
 */
export const WorkshopRoom = retryingLazy(
  () => loadWorkshopRoom().then((module) => module.WorkshopRoom),
  <SessionLoading />,
);

/** Asks for the workshop ahead of need. A failure is left to WorkshopRoom, which asks again. */
export function preloadWorkshopRoom(): void {
  void loadWorkshopRoom().catch(() => undefined);
}
