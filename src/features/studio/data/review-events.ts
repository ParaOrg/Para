import type { PlaceTold } from './boxes-left';

const changes = new EventTarget();
const unanswered = new EventTarget();
const placeListeners = new Set<(told: PlaceTold) => void>();

export function notifyReviewChange(): void {
  changes.dispatchEvent(new Event('change'));
}

export function subscribeReviewChanges(onChange: () => void): () => void {
  changes.addEventListener('change', onChange);
  return () => changes.removeEventListener('change', onChange);
}

/** A publish had no answer, so the map may have changed all the same. */
export function notifyPublishUnanswered(): void {
  unanswered.dispatchEvent(new Event('change'));
}

export function subscribePublishUnanswered(onUnanswered: () => void): () => void {
  unanswered.addEventListener('change', onUnanswered);
  return () => unanswered.removeEventListener('change', onUnanswered);
}

/** The other boxes of a place were looked at after a publish there (place-publish.ts). */
export function notifyPlaceChecked(told: PlaceTold): void {
  for (const hear of placeListeners) hear(told);
}

export function subscribePlaceChecked(hear: (told: PlaceTold) => void): () => void {
  placeListeners.add(hear);
  return () => {
    placeListeners.delete(hear);
  };
}
