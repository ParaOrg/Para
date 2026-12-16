import { useContext, type ReactNode } from 'react';

import { MapSwitch, StudioBrand, ViewsMenu, type SwitchOption } from '@/features/studio';

import { MapBandContext } from './map-band-context';

interface StudioTopBarProps {
  /** The map shown, or the OSM routes page while it stands under the bar. */
  value: SwitchOption;
  onChange: (next: SwitchOption) => void;
  /** The account, at the bar's right: AccountMenu, or its Sign in. */
  account: ReactNode;
}

/**
 * The Studio bar (option A of "Proposal: Studio top navigation", Figma 5244:2707): the page's
 * banner, one white bar across the whole window, the same on every map and on the OSM routes page,
 * so nothing in it moves between them. "Para Studio" at the left, the map switch centred, the
 * account at the right. On a phone, where the switch's four options don't fit, they fold into a
 * views menu beside "Studio", whose label gives way first on the narrowest. A drawing's sidebar
 * starts under it. Its breakpoint is its own width (a container query, 768 px), which on the page
 * is the window's.
 */
export function StudioTopBar({ value, onChange, account }: StudioTopBarProps) {
  const barRef = useContext(MapBandContext);
  return (
    <header
      ref={barRef ?? undefined}
      data-testid="studio-top-bar"
      className="@container relative z-30 shrink-0 bg-surface pt-[env(safe-area-inset-top)]"
    >
      <div className="relative flex h-13 items-center gap-3 pr-[calc(1rem+env(safe-area-inset-right))] pl-[calc(1rem+env(safe-area-inset-left))] @3xl:h-14 @3xl:gap-5">
        {/* The bar's foot line, drawn inside it rather than as a border, so the menus hung from
            the bar's foot (top: 100%) start at its very edge. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-border-primary" />
        <StudioBrand />
        <div className="min-w-0 @3xl:hidden">
          <ViewsMenu value={value} onChange={onChange} />
        </div>
        <div className="absolute top-1/2 left-1/2 hidden -translate-1/2 @3xl:block">
          <MapSwitch value={value} onChange={onChange} />
        </div>
        <div className="ml-auto shrink-0">{account}</div>
      </div>
    </header>
  );
}
