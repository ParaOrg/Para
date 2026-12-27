import { useContext, type ReactNode, type Ref } from 'react';

import { MapSwitch, StudioBrand, ViewsMenu, type SwitchOption } from '@/features/studio';
import { cn } from '@/shared/utils/cn';

import { MapBandContext } from './map-band-context';

interface StudioTopBarProps {
  /** The map shown, or the OSM routes page while it stands under the bar. */
  value: SwitchOption;
  onChange: (next: SwitchOption) => void;
  /** The account, at the bar's right: AccountMenu, or its Sign in. */
  account: ReactNode;
  /**
   * Where the place search draws its field (StudioSearch's `barSlot`). Hidden on the OSM routes
   * page, which has no map for a result to land on.
   */
  searchSlotRef?: Ref<HTMLDivElement>;
  /**
   * A sheet is open over the map: the search is out of reach, as the map under the sheet is, so
   * it cannot act on what the sheet is saving, and "/" finds nothing to focus.
   */
  isSearchInert?: boolean;
}

// Opened on a phone, the search takes the whole bar: what else is in it steps aside.
const STEPS_ASIDE_ON_A_PHONE = '@max-bar-wide:group-has-[[data-search-spread]]/bar:hidden';

/**
 * The Studio bar (Figma B1, 66:4930, and B7, 66:6527): the page's banner, one white bar across the
 * whole window, the same on every map and on the OSM routes page, so nothing in it moves between
 * them. "Para Studio" and the place search at the left, the view switch in the middle and the
 * account at the right. With no room for the field beside the switch the search is a magnifier
 * beside the account, and opened from it the field takes the switch's place. On a phone, where the
 * switch's four options don't fit, they fold into a views menu beside "Studio", whose label gives
 * way first on the narrowest. A drawing's sidebar starts under it. Its breakpoints are its own
 * width (a container query named `bar`, `@bar-wide` and `@bar-search`), which on the page is the
 * window's.
 */
export function StudioTopBar({
  value,
  onChange,
  account,
  searchSlotRef,
  isSearchInert = false,
}: StudioTopBarProps) {
  const barRef = useContext(MapBandContext);
  return (
    <header
      ref={barRef ?? undefined}
      data-testid="studio-top-bar"
      className="group/bar @container/bar relative z-30 shrink-0 bg-para-surface-default pt-[env(safe-area-inset-top)]"
    >
      <div className="relative flex h-12 items-center gap-2 pr-[calc(0.5rem+env(safe-area-inset-right))] pl-[calc(0.5rem+env(safe-area-inset-left))] @bar-wide:h-14 @bar-wide:gap-3 @bar-wide:pr-[calc(1rem+env(safe-area-inset-right))] @bar-wide:pl-[calc(1rem+env(safe-area-inset-left))]">
        {/* The bar's foot line, drawn inside it rather than as a border, so the menus hung from
            the bar's foot (top: 100%) start at its very edge. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-para-border-default" />
        <div className={cn('flex shrink-0', STEPS_ASIDE_ON_A_PHONE)}>
          <StudioBrand />
        </div>
        <div className={cn('min-w-0 @bar-wide:hidden', STEPS_ASIDE_ON_A_PHONE)}>
          <ViewsMenu value={value} onChange={onChange} />
        </div>
        <div
          ref={searchSlotRef}
          inert={isSearchInert}
          className={cn('flex min-w-0 flex-1 self-stretch', value === 'osm-routes' && 'hidden')}
        />
        <div className="absolute left-1/2 hidden -translate-x-1/2 group-has-[[data-search-spread]]/bar:hidden! @bar-wide:block">
          <MapSwitch value={value} onChange={onChange} />
        </div>
        <div className={cn('ml-auto shrink-0', STEPS_ASIDE_ON_A_PHONE)}>{account}</div>
      </div>
    </header>
  );
}
