import { cn } from '@/shared/utils/cn';

interface SheetGrabberProps {
  /** The room around it, its sheet's own: 8 over it, and what stands between it and the head. */
  className?: string;
}

/**
 * SheetGrabber (Figma 5385:2714): the bar drawn at the top of a sheet's head. Drawn only: the
 * sheet's own handle is the keyboard's and the screen reader's (BottomSheet's `handle`). It fades
 * as its sheet reaches the screen's top (sheet-at-top.ts), and is gone where the sheet floats.
 */
export function SheetGrabber({ className }: SheetGrabberProps) {
  return (
    <div
      aria-hidden
      data-sheet-grabber
      className={cn('flex shrink-0 justify-center pt-2 @float:hidden', className)}
    >
      <span className="h-1.25 w-9 rounded-full bg-stroke-secondary" />
    </div>
  );
}
