import { cn } from '@/shared/utils/cn';

interface PointRowState {
  isSelected: boolean;
  isLit: boolean;
  /** Nothing is drawn yet, and the first click on the map goes here. */
  isNext?: boolean;
}

/**
 * A row of the points list (Figma 5448:3118), 40 tall: grey at rest, the brand's pale once its
 * point is lit, and with a brand line round it while its point is selected, or on white while it
 * waits for the first click (5448:7511). The line and the focus are drawn inside: outside, the list
 * would cut them off.
 */
export function pointRowClasses({ isSelected, isLit, isNext = false }: PointRowState): string {
  return cn(
    'relative flex h-10 w-full items-center gap-2.5 rounded-xl-lower pr-3 pl-2 text-left font-sn-pro -outline-offset-2',
    rowColour({ isSelected, isLit, isNext }),
    (isSelected || isNext) && 'inset-ring-[1.5px] inset-ring-parabrand-11',
  );
}

function rowColour({ isSelected, isLit, isNext }: PointRowState): string {
  if (isNext) return 'bg-bg-surface';
  return isSelected || isLit ? 'bg-parabrand-100' : 'bg-bg-fill-secondary';
}

/** How far along the line, at a row's right. */
export function pointDistanceClasses(isSelected: boolean): string {
  return cn(
    'shrink-0 text-xs/4 font-medium',
    isSelected ? 'text-parabrand-11' : 'text-text-tertiary',
  );
}
