import { cn } from '@/shared/utils/cn';

interface PointRowState {
  isSelected: boolean;
  isLit: boolean;
  /** Nothing is drawn yet, and the first click on the map goes here. */
  isNext?: boolean;
}

/**
 * A row of the points list (Figma 5448:3118), 40 tall and round: white in a grey line at rest, grey once its
 * point is lit, violet in a violet line while its point is selected, and white in that line while it
 * waits for the first click (5448:7511). The line and the focus are drawn inside: outside, the list
 * would cut them off.
 */
export function pointRowClasses({ isSelected, isLit, isNext = false }: PointRowState): string {
  return cn(
    'relative flex h-10 w-full items-center gap-2.5 rounded-full pr-3 pl-2 text-left font-sn-pro -outline-offset-2',
    rowColour({ isSelected, isLit, isNext }),
    isSelected || isNext
      ? 'inset-ring-[1.5px] inset-ring-para-border-focus'
      : 'inset-ring inset-ring-para-border-default',
  );
}

function rowColour({ isSelected, isLit, isNext }: PointRowState): string {
  if (isSelected && !isNext) return 'bg-para-surface-selected';
  return isLit && !isNext ? 'bg-para-surface-hover' : 'bg-para-surface-default';
}

/** How far along the line, at a row's right. */
export function pointDistanceClasses(isSelected: boolean): string {
  return cn(
    'shrink-0 text-xs/4 font-medium',
    isSelected ? 'text-para-text-action' : 'text-text-tertiary',
  );
}
