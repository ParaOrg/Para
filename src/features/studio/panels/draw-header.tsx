import { IconButton } from '@/design-system/primitives/icon-button';
import { ArrowLeftIcon } from '@/shared/ui/arrow-left-icon';
import { CloseIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

interface DrawHeaderProps {
  /** The heading's id: the form is named by it. */
  id: string;
  title: string;
  /** How long the line is, which a phone's card says; none until it has a length. */
  length: string | null;
  isPhone: boolean;
  /** A route's return trip: the way out is back to that route, at the left on a computer (D8). */
  isReturnTrip?: boolean;
  /** Leaves the drawing, asking first when that would lose something. */
  onClose: () => void;
}

/**
 * What is being drawn, and its ✕ (the studio's Figma, D1): the panel's heading, or on a phone a
 * card over the top of the page, which has no room for the studio's bar while a line is drawn.
 */
export function DrawHeader({
  id,
  title,
  length,
  isPhone,
  isReturnTrip = false,
  onClose,
}: DrawHeaderProps) {
  if (isPhone)
    return (
      <div className="fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-30 flex h-13 items-center gap-1 rounded-2xl bg-para-surface-raised pr-4 pl-1 font-sn-pro shadow-large">
        <button
          type="button"
          aria-label="Close"
          data-draw-close
          onClick={onClose}
          className="grid size-11 shrink-0 place-items-center rounded-lg text-para-icon-primary hover:bg-para-surface-hover"
        >
          <span aria-hidden className="size-5 *:size-full">
            <CloseIcon />
          </span>
        </button>
        <h2 id={id} className="min-w-0 flex-1 truncate text-base font-bold">
          {title}
        </h2>
        {length && <p className="shrink-0 text-base font-bold">{length}</p>}
      </div>
    );
  return (
    <div className={cn('flex shrink-0 items-center gap-2', isReturnTrip && 'flex-row-reverse')}>
      <h2 id={id} className="min-w-0 flex-1 truncate text-xl/7 font-bold">
        {title}
      </h2>
      <IconButton
        variant="plain"
        size="small"
        icon={isReturnTrip ? <ArrowLeftIcon /> : <CloseIcon />}
        label={isReturnTrip ? 'Back' : 'Close'}
        tooltip="top"
        onClick={onClose}
      />
    </div>
  );
}
