import type { ReactNode, Ref } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { CloseIcon } from '@/shared/ui/route-icons';

interface DialogTitleProps {
  /** The dialog is labelled by it. */
  id: string;
  title: string;
  /** For a dialog that opens on its heading. */
  ref?: Ref<HTMLHeadingElement>;
  /** The line under it, and the id a dialog may be described by. */
  detail?: ReactNode;
  detailId?: string;
  /** What stands before the title: a window's way back. */
  before?: ReactNode;
  /** ✕ at its right; none on a window the page needs an answer to. */
  onClose?: () => void;
}

/** A studio window's heading: the title, the line under it, and ✕ (Figma 63:223, 82:1193). */
export function DialogTitle({
  id,
  title,
  ref,
  detail,
  detailId,
  before,
  onClose,
}: DialogTitleProps) {
  return (
    <div className="flex items-start gap-3">
      {before}
      <div className="flex min-w-0 flex-1 flex-col gap-1 self-center break-words">
        <h2
          id={id}
          ref={ref}
          tabIndex={ref ? -1 : undefined}
          className="text-xl/7 font-bold text-para-text-primary outline-none"
        >
          {title}
        </h2>
        {detail && (
          <p id={detailId} className="text-base/6 font-medium text-para-text-secondary">
            {detail}
          </p>
        )}
      </div>
      {onClose && (
        <IconButton
          variant="plain"
          size="small"
          label="Close"
          tooltip="top"
          onClick={onClose}
          icon={<CloseIcon />}
        />
      )}
    </div>
  );
}
