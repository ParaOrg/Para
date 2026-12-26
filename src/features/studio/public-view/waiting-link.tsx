import type { Ref } from 'react';

import { ChevronLeftIcon } from '@/shared/ui/route-icons';

import { StudioIcon } from '../common/studio-icon';

interface WaitingLinkProps {
  ref?: Ref<HTMLButtonElement>;
  detail: string;
  onPress: () => void;
}

/** The way to what waits for tonight's publish, with how much it is (Figma 73:1172). */
export function WaitingLink({ ref, detail, onPress }: WaitingLinkProps) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onPress}
      className="flex w-full items-center gap-3 rounded-xl border border-para-border-subtle px-3 py-2.5 text-left hover:bg-para-surface-hover"
    >
      <span aria-hidden className="size-5 shrink-0 text-para-text-info *:size-full">
        <StudioIcon sign="clock" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col text-sm/5">
        <span className="font-semibold text-para-text-primary">Waiting for tonight’s publish</span>
        <span className="text-para-text-secondary">{detail}</span>
      </span>
      <span aria-hidden className="size-4 shrink-0 rotate-180 text-para-icon-secondary *:size-full">
        <ChevronLeftIcon />
      </span>
    </button>
  );
}
