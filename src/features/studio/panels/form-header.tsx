import type { ReactNode } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';

import { BackArrow } from '../common/back-arrow';

interface FormHeaderProps {
  /** The heading's id: the form is named by it. */
  id: string;
  title: string;
  /** What its arrow does, to a screen reader. */
  backLabel: string;
  onBack: () => void;
  isDisabled?: boolean;
  isPhone: boolean;
  /** What stands of it, which a phone's card has beside the title. */
  pill?: ReactNode;
}

/**
 * What a drawing's form is at, and the way back (the studio's Figma, E1 and G1): the panel's
 * heading, or on a phone a card over the top of the page, which has no room for the studio's bar
 * while a line or a box is drawn.
 */
export function FormHeader({
  id,
  title,
  backLabel,
  onBack,
  isDisabled = false,
  isPhone,
  pill,
}: FormHeaderProps) {
  return (
    <div
      className={
        isPhone
          ? 'fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-30 flex min-h-13 items-center gap-2 rounded-2xl bg-para-surface-default py-2 pr-4 pl-2 font-sn-pro shadow-large'
          : 'flex shrink-0 items-center gap-2 px-4 pt-4 pb-1 lg:px-5 lg:pt-5'
      }
    >
      <IconButton
        variant="plain"
        size="small"
        label={backLabel}
        data-draw-close={isPhone || undefined}
        tooltip={isPhone ? undefined : 'top'}
        icon={<BackArrow />}
        onClick={onBack}
        disabled={isDisabled}
      />
      <h2
        id={id}
        className={
          isPhone
            ? 'min-w-0 flex-1 truncate text-base font-bold'
            : 'min-w-0 flex-1 text-xl/7 font-bold break-words'
        }
      >
        {title}
      </h2>
      {isPhone && pill}
    </div>
  );
}
