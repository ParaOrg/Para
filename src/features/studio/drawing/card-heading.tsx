import { CloseIcon } from '@/shared/ui/route-icons';

interface CardHeadingProps {
  id: string;
  title: string;
  /** Under the title; none for a corner of a hotspot's outline. */
  detail?: string;
  onClose: () => void;
}

/** The top of the selected points' card: what is selected, where it is, and Close. */
export function CardHeading({ id, title, detail, onClose }: CardHeadingProps) {
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <h2 id={id} className="text-base-lower font-bold text-text-primary">
          {title}
        </h2>
        {detail && <p className="text-sm/5 text-text-tertiary">{detail}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        aria-keyshortcuts="Escape"
        title="Close (Escape)"
        className="flex size-8 shrink-0 items-center justify-center rounded-lg text-para-text-primary hover:bg-para-surface-hover"
      >
        <span aria-hidden className="size-5 *:size-full">
          <CloseIcon />
        </span>
      </button>
    </div>
  );
}
