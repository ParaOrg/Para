import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

interface PictureBoxProps {
  /** The picture's address; null before one is chosen. */
  src: string | null;
  /** A file is held over it. */
  isDropTarget?: boolean;
  /** Under the picture: how to choose one. */
  children?: ReactNode;
}

/** The grey box a signboard's own page shows its picture in, 80 tall (Figma 5485:10417). */
export function PictureBox({ src, isDropTarget = false, children }: PictureBoxProps) {
  return (
    <div
      className={cn(
        'flex w-full shrink-0 flex-col items-center gap-3 rounded-xl bg-bg-surface-secondary p-4',
        isDropTarget && 'outline-2 -outline-offset-2 outline-para-border-focus outline-dashed',
      )}
    >
      {src && (
        <img
          data-testid="signboard-picture"
          src={src}
          alt=""
          className="h-20 max-w-full object-contain"
        />
      )}
      {children}
    </div>
  );
}
