import { cn } from '@/shared/utils/cn';

interface SheetGrabberProps {
  /** What is under it: the search's field (or the row in its place), or a card's title, which stands closer. */
  over: 'field' | 'title';
}

/**
 * Its room under it, 10 or 4. With its own 13 the block is at most 23, and a sheet at the top moves
 * up into all but 12 of it (sheet-at-top.ts): never more than the 12 its content is taller (`-mb-3`).
 */
const ROOM_UNDER = { field: 'pb-2.5', title: 'pb-1' } satisfies Record<
  SheetGrabberProps['over'],
  string
>;

/**
 * SheetGrabber (Figma 5385:2714): the bar drawn at the top of a sheet's head. Drawn only: the
 * sheet's own handle is the keyboard's and the screen reader's (BottomSheet's `handle`). It fades
 * as its sheet reaches the screen's top (sheet-at-top.ts), and is gone where the sheet floats.
 */
export function SheetGrabber({ over }: SheetGrabberProps) {
  return (
    <div
      aria-hidden
      data-sheet-grabber
      className={cn('flex shrink-0 justify-center pt-2 @float:hidden', ROOM_UNDER[over])}
    >
      <span className="h-1.25 w-9 rounded-full bg-stroke-secondary" />
    </div>
  );
}
