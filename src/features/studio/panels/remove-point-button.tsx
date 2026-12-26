import { CloseIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

interface RemovePointButtonProps {
  /** The point as the row names it: "2: Liwasan". */
  point: string;
  /** Its row is selected or lit: the ✕ shows without being pointed at. */
  isInHand: boolean;
  onRemove: () => void;
}

/** Takes a row's point off the line, as its card's Delete does: on the row pointed at, or in hand. */
export function RemovePointButton({ point, isInHand, onRemove }: RemovePointButtonProps) {
  return (
    <button
      type="button"
      aria-label={`Remove point ${point}`}
      title="Remove this point"
      onClick={onRemove}
      className={cn(
        '-mr-1 size-8 shrink-0 place-items-center rounded-full text-para-icon-primary hover:bg-para-surface-pressed',
        isInHand
          ? 'relative grid'
          : 'relative hidden group-focus-within/row:grid group-hover/row:grid',
      )}
    >
      <span aria-hidden className="size-5 *:size-full">
        <CloseIcon />
      </span>
    </button>
  );
}
