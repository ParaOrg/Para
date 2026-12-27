interface SignboardItemProps {
  src: string;
  position: number;
  isBusy: boolean;
  /** Absent for the first board: there is nothing earlier to move it past. */
  onMoveEarlier?: () => void;
  onRemove: () => void;
}

/** One board as the public card shows it, 40 tall at its own width, with ‹ to move it earlier and ✕ to take it off. */
export function SignboardItem({
  src,
  position,
  isBusy,
  onMoveEarlier,
  onRemove,
}: SignboardItemProps) {
  return (
    <li
      data-testid="signboard-item"
      className="flex items-center gap-1 rounded-lg bg-para-surface-sunken p-1"
    >
      <img src={src} alt={`Signboard ${position}`} className="block h-10 w-auto max-w-full" />
      {onMoveEarlier && (
        <button
          type="button"
          disabled={isBusy}
          onClick={onMoveEarlier}
          aria-label={`Move signboard ${position} earlier`}
          className="rounded-lg px-1.5 py-1 text-sm text-para-text-secondary hover:bg-para-surface-hover disabled:text-para-text-disabled"
        >
          ‹
        </button>
      )}
      <button
        type="button"
        disabled={isBusy}
        onClick={onRemove}
        aria-label={`Remove signboard ${position}`}
        className="rounded-lg px-1.5 py-1 text-sm text-para-text-danger hover:bg-para-status-danger disabled:text-para-text-disabled"
      >
        ✕
      </button>
    </li>
  );
}
