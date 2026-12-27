import { cn } from '@/shared/utils/cn';

interface PointRowState {
  isSelected: boolean;
  isLit: boolean;
  /** Nothing is drawn yet, and the first click on the map goes here. */
  isNext?: boolean;
}

/**
 * A row of the points list (the studio's Figma, D1 to D6), 44 tall and 48 under a finger, round:
 * white in a grey line at rest, grey once its point is lit, and ringed in violet while its point is
 * selected or while it waits for the first click. The list leaves the ring its room (ROW_ROOM).
 */
export function pointRowClasses({ isSelected, isLit, isNext = false }: PointRowState): string {
  return cn(
    'group/row relative flex h-12 w-full items-center gap-2 rounded-full pr-3 pl-2.5 text-left font-sn-pro inset-ring inset-ring-para-border-default lg:h-11',
    isLit && !isNext ? 'bg-para-surface-hover' : 'bg-para-surface-default',
    (isSelected || isNext) && 'outline-2 outline-offset-2 outline-para-border-focus',
  );
}

/** Room round a row for its ring, which a scrolling list would cut off. */
export const ROW_ROOM = '-m-1 p-1';

/** The button a row is, under its words, and under its ✕. */
export const ROW_BUTTON = 'absolute inset-0 rounded-full';

/** A row's words: a press on them is the row's own. */
export const ROW_NAME = 'min-w-0 flex-1 truncate text-base font-medium text-para-text-primary';

/** How far along the line, at a row's right; its ✕ takes the place while the row is in hand. */
export function pointDistanceClasses(isInHand: boolean): string {
  return cn(
    'pointer-events-none relative shrink-0 text-sm/5 text-para-text-secondary group-focus-within/row:hidden group-hover/row:hidden',
    isInHand && 'hidden',
  );
}
