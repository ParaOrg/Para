const changes = new EventTarget();
const boxesLeft = new Set<(message: string | null) => void>();

export function notifyReviewChange(): void {
  changes.dispatchEvent(new Event('change'));
}

export function subscribeReviewChanges(onChange: () => void): () => void {
  changes.addEventListener('change', onChange);
  return () => changes.removeEventListener('change', onChange);
}

/** A hotspot was published: what its place's other boxes still need (boxes-left.ts), null for nothing. */
export function notifyBoxesLeft(message: string | null): void {
  for (const hear of boxesLeft) hear(message);
}

export function subscribeBoxesLeft(hear: (message: string | null) => void): () => void {
  boxesLeft.add(hear);
  return () => {
    boxesLeft.delete(hear);
  };
}
