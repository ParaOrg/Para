// eslint-disable-next-line no-restricted-syntax -- WorkshopRoom's own note says why it is not a retryingLazy
import { lazy } from 'react';

const loadWorkshopRoom = () => import('./workshop-room');

/**
 * The workshop, with the map and every tool, apart from the door: signing in needs none of it.
 * Fetched as the studio opens (preloadWorkshopRoom), so it is mostly here by the time an editor
 * is through. Drawn inside a Suspense.
 *
 * One that could not be fetched is the page's error screen, whose Try again loads the page afresh.
 * Not a retryingLazy, which asks again at a second address: the studio's other lazy parts import
 * this chunk by its first, so they would stay failed, or bring a second copy of the studio's state.
 */
export const WorkshopRoom = lazy(() =>
  loadWorkshopRoom().then((module) => ({ default: module.WorkshopRoom })),
);

/** Asks for the workshop ahead of need. A failure is WorkshopRoom's to show, once it is drawn. */
export function preloadWorkshopRoom(): void {
  void loadWorkshopRoom().catch(() => undefined);
}
