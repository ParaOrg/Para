import { CrossIcon } from '../search/cross-icon';

/** Go here's ✕, on its list and on its trip (Figma frames 8 and 11). */
export function CloseGoHere({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      aria-label="Close Go here"
      title="Close Go here"
      onClick={onClose}
      className="size-8 shrink-0 rounded-full bg-surface-secondary p-1.5 text-text-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-brand-surface"
    >
      <CrossIcon />
    </button>
  );
}
