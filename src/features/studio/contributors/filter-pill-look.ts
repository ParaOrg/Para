import { cn } from '@/shared/utils/cn';

import { chipClasses } from '../common/chip-look';

/** A filter's pill, 30 tall and as wide as its choice: violet while it leaves something out. */
export const pillClasses = (isNarrowed: boolean): string =>
  cn('flex items-center gap-1 px-2.5 py-1', chipClasses(isNarrowed));
