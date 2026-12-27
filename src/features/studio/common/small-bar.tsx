import { useRef, type ComponentProps, type ReactNode } from 'react';

import { ChevronDownIcon } from '@/shared/ui/route-icons';

import { useSmallFocus } from './use-small-focus';

interface SmallBarProps extends Pick<
  ComponentProps<'button'>,
  'onClick' | 'onPointerDown' | 'onPointerUp'
> {
  /** What the sheet is, as its own heading says it. */
  title: string;
  /** One line of what it holds. */
  detail: ReactNode;
  /** The sheet is small. The arrow is kept in the page either way, to know where the focus was. */
  isShown: boolean;
  /** Draws the handle over the words, where the sheet's own is hidden. */
  hasHandle?: boolean;
}

/**
 * What is left of a phone's sheet pulled all the way down (the studio's Figma, M): what it is, one
 * line of what it holds, and the arrow that opens it again. The arrow takes a press or a pull
 * anywhere on the bar, the handle over it too.
 */
export function SmallBar({
  title,
  detail,
  isShown,
  hasHandle = false,
  onClick,
  ...pull
}: SmallBarProps) {
  const arrowRef = useRef<HTMLButtonElement>(null);
  const noticePress = useSmallFocus(arrowRef, isShown);
  return (
    <div
      hidden={!isShown}
      data-sheet-small={isShown || undefined}
      className="relative bg-para-surface-raised font-sn-pro text-para-text-primary"
    >
      {hasHandle && (
        <span
          aria-hidden
          className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-para-border-strong"
        />
      )}
      <div
        className={`flex items-center gap-2 px-4 pb-[calc(0.75rem+var(--map-safe-bottom,env(safe-area-inset-bottom)))] ${hasHandle ? 'pt-5' : 'pt-1'}`}
      >
        <div className="min-w-0 flex-1">
          {isShown && (
            <>
              <p className="truncate text-base/6 font-bold">{title}</p>
              <p className="min-h-5 truncate text-sm/5 text-para-text-secondary">{detail}</p>
            </>
          )}
        </div>
        <button
          ref={arrowRef}
          type="button"
          aria-label={`Open ${title}`}
          aria-expanded={false}
          onClick={(event) => {
            noticePress(event);
            onClick?.(event);
          }}
          {...pull}
          className="grid size-10 shrink-0 touch-none place-items-center rounded-lg text-para-icon-primary after:absolute after:inset-0 after:-top-6"
        >
          <span aria-hidden className="size-5 rotate-180 *:size-full">
            <ChevronDownIcon />
          </span>
        </button>
      </div>
    </div>
  );
}
