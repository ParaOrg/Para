import { cn } from '@/shared/utils/cn';

/** The ground a one-of-several switch stands on: grey, its options inside it (the studio's Figma, 21:544). */
export const SEGMENTS = 'flex rounded-xl bg-para-surface-sunken p-1';

/** One option: the chosen one is lifted onto white and semibold, so its shape says it too. */
export function segmentClasses(isChosen: boolean): string {
  return cn(
    'flex cursor-pointer items-center justify-center rounded-lg py-1.5 font-sn-pro text-sm/5 whitespace-nowrap',
    'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-para-border-focus',
    isChosen
      ? 'bg-para-surface-default font-semibold text-para-text-primary shadow-sm'
      : 'font-medium text-para-text-secondary hover:text-para-text-primary',
  );
}
