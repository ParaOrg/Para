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
 * The Studio bar (option A of "Proposal: Studio top navigation", Figma 5244:2707): the page's
 * banner, one white bar across the whole window, the same on every map and on the OSM routes page,
 * so nothing in it moves between them. "Para Studio" at the left, then the place search (option A
 * of "Proposal: Search in the top bar", 5300:3087) in the room up to the map switch, centred, and
 * the account at the right; the search opened from its magnifier takes the switch's place. On a
 * phone, where the switch's four options don't fit, they fold into a views menu beside "Studio",
 * whose label gives way first on the narrowest, and the search's magnifier stands by the account.
 * A drawing's sidebar starts under it. Its breakpoint is its own width (a container query named
 * `bar`, `@bar-wide`: 832, where the switch has room beside the name and the search's
 * magnifier), which on the page is the window's.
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
      className="group/bar @container/bar relative z-30 shrink-0 bg-surface pt-[env(safe-area-inset-top)]"
    >
      {/* On a computer three columns, the outer two alike, so the switch stays centred. */}
      <div className="relative flex h-13 items-center gap-3 pr-[calc(1rem+env(safe-area-inset-right))] pl-[calc(1rem+env(safe-area-inset-left))] @bar-wide:grid @bar-wide:h-14 @bar-wide:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @bar-wide:gap-0 @bar-wide:group-has-[[data-search-spread]]/bar:grid-cols-[minmax(0,1fr)_auto]!">
        {/* The bar's foot line, drawn inside it rather than as a border, so the menus hung from
            the bar's foot (top: 100%) start at its very edge. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-border-primary" />
        <div className="contents @bar-wide:flex @bar-wide:min-w-0 @bar-wide:items-center @bar-wide:gap-6 @bar-wide:self-stretch">
          <div className={cn('flex shrink-0', STEPS_ASIDE_ON_A_PHONE)}>
            <StudioBrand />
          </div>
          <div className={cn('min-w-0 @bar-wide:hidden', STEPS_ASIDE_ON_A_PHONE)}>
            <ViewsMenu value={value} onChange={onChange} />
          </div>
          {/* 24 clear of the switch, or of the account while the switch steps aside. */}
          <div
            ref={searchSlotRef}
            inert={isSearchInert}
            className={cn(
              'flex min-w-0 flex-1 self-stretch @bar-wide:pr-6',
              value === 'osm-routes' && 'hidden',
            )}
          />
        </div>
        <div className="hidden group-has-[[data-search-spread]]/bar:hidden! @bar-wide:block">
          <MapSwitch value={value} onChange={onChange} />
        </div>
        <div className={cn('ml-auto shrink-0 @bar-wide:justify-self-end', STEPS_ASIDE_ON_A_PHONE)}>
          {account}
        </div>
      </div>
    </header>
  );
}
