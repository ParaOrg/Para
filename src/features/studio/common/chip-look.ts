import { cn } from '@/shared/utils/cn';

/** A chip's colours, 28 tall and round (the studio's Figma, 10:46): violet once it is on. */
export function chipClasses(isOn: boolean): string {
  return cn(
    'rounded-full border text-sm/5 font-medium',
    isOn
      ? 'border-para-border-selected bg-para-surface-selected text-para-text-action'
      : 'border-para-border-default bg-para-surface-default text-para-text-primary hover:bg-para-surface-hover',
  );
}
