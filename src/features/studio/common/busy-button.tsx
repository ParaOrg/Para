import type { ComponentProps } from 'react';

import { Button } from '@/design-system/primitives/button';

import { BusySpinner } from './busy-spinner';

type BusyButtonProps = ComponentProps<typeof Button> & {
  /** What it does is under way: it keeps its colours and turns a spinner, where one merely off goes grey. */
  isBusy: boolean;
};

/** A Button that says it is at work. Its label says at what, and its `disabled` stays its owner's to set. */
export function BusyButton({ isBusy, firstIcon, ...button }: BusyButtonProps) {
  return (
    <Button
      {...button}
      data-busy={isBusy || undefined}
      firstIcon={isBusy ? <BusySpinner /> : firstIcon}
    />
  );
}
