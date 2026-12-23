import type { ReactNode, Ref } from 'react';

import { cn } from '@/shared/utils/cn';

import { TAB_ATTR } from './tab-attr';

export interface TabBarItem<TName extends string = string> {
  name: TName;
  /** Its words; a node only where one of them is drawn its own way (AppTabBar's running time). */
  label: ReactNode;
  /** A 24-square drawing in currentColor (AppTabIcon). */
  icon: ReactNode;
  /** Another page: the tab is a link. */
  href?: string;
  /** A screen of this page: the tab is a button. With neither, it is the screen showing. */
  onClick?: () => void;
  /** A finger landing on the tab, before its tap: the page may fetch that tab's screen ahead. */
  onPointerDown?: () => void;
  /** The tab's button, so focus can come back to it. */
  ref?: Ref<HTMLButtonElement>;
}

interface TabBarProps<TName extends string> {
  items: readonly TabBarItem<TName>[];
  /** The tab marked: the screen showing, or the one a screen inside it belongs to. */
  marked: NoInfer<TName>;
  /** The bar, for a page that slides its pill along it. */
  barRef?: Ref<HTMLDivElement>;
  /**
   * The pill, for a page that places and slides it itself (useSlidingPill). Without one, the
   * marked tab wears the pill's fill in place.
   */
  pillRef?: Ref<HTMLSpanElement>;
  /** More classes on the bar, for the page's own motion. */
  barClassName?: string;
}

/** 72 wide, or as wide as its words need: at large text the tabs give up width before the bar outgrows the phone. */
const TAB =
  'relative flex w-18 min-w-min flex-col items-center rounded-full py-1 text-xs/4 font-medium';

/**
 * The bar of tabs at a page's foot (Figma's BottomToolbar, 4496:10482): an icon over each tab's
 * words, the marked one dark on the pill, the rest grey. A tab is a link to another page, a
 * button for a screen of this one, or plain words for the screen showing.
 */
export function TabBar<TName extends string>({
  items,
  marked,
  barRef,
  pillRef,
  barClassName,
}: TabBarProps<TName>) {
  return (
    <nav aria-label="Screens" className="flex justify-center">
      <div
        ref={barRef}
        // No pan, scroll or text selection from a finger on the bar: a page may slide its pill.
        className={cn(
          'relative flex min-w-0 touch-none items-center rounded-full bg-surface p-1 font-sn-pro shadow-large select-none',
          barClassName,
        )}
      >
        {pillRef && (
          <span
            ref={pillRef}
            aria-hidden
            className="absolute inset-y-1 left-0 rounded-full bg-surface-tertiary"
          />
        )}
        {items.map((item) => (
          <Tab
            key={item.name}
            item={item}
            isMarked={item.name === marked}
            hasOwnFill={!pillRef && item.name === marked}
          />
        ))}
      </div>
    </nav>
  );
}

interface TabProps {
  item: TabBarItem;
  isMarked: boolean;
  /** No pill on the bar: the marked tab is filled itself. */
  hasOwnFill: boolean;
}

function Tab({ item, isMarked, hasOwnFill }: TabProps) {
  const { name, label, icon, href, onClick, onPointerDown, ref } = item;
  const className = cn(
    TAB,
    isMarked ? 'text-content-primary' : 'text-content-quaternary',
    hasOwnFill && 'bg-surface-tertiary',
  );
  const shared = {
    [TAB_ATTR]: name,
    'aria-current': isMarked ? ('page' as const) : undefined,
    className,
  };
  if (href !== undefined) {
    return (
      <a {...shared} href={href} onPointerDown={onPointerDown}>
        {icon}
        {label}
      </a>
    );
  }
  if (onClick) {
    return (
      <button {...shared} ref={ref} type="button" onPointerDown={onPointerDown} onClick={onClick}>
        {icon}
        {label}
      </button>
    );
  }
  return (
    <span {...shared}>
      {icon}
      {label}
    </span>
  );
}
