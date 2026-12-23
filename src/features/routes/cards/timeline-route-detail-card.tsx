import type { ReactNode, Ref } from 'react';

import { BottomSheet, type SheetHeight } from '@/shared/ui/bottom-sheet';
import type { SheetShape } from '@/shared/ui/sheet-gesture';

import { ROUTE_SHEET_SHAPE } from './route-sheet-shape';
import { TripDetail, type TripDetailProps } from './trip-detail';
import { TripEndsCard } from './trip-ends-card';

/** How a page wants the trip's sheet; the studio leaves it as the route list's. */
export interface TripSheet {
  /** Its Low and full height, where they are not the route list's (ROUTE_SHEET_SHAPE). */
  shape: SheetShape;
  /** Whether a pull down from Low closes it (BottomSheet's). */
  closesOnPull: boolean;
}

type Props = TripDetailProps & {
  onSwitch: () => void; // ⇅ on the ends card: the same route the other way, unless not `switchable`.
  switchable: boolean;
  /** Where ⇅ leads (switchWord), which it says after its name. Null on a loop. */
  wayTo: string | null;
  /** The route's via, under End's place (TripEndsCard); absent with none. */
  via?: string;
  /** The sheet's name for a screen reader, where `origin → destination` does not say it (a loop's). */
  label?: string;
  /** A loop's name, for its ends card (TripEndsCard); absent on any other trip. */
  loopName?: string;
  /** Escape, and a pull down from Low where that closes it. It has no ✕ (Figma 4831:51289). */
  onClose: () => void;
  sheet?: TripSheet;
  /** The dock the card sits in, for the map to glide clear of it. */
  dockRef?: Ref<HTMLDivElement>;
  /** Its height, shared with the list or card it was opened from (BottomSheet). */
  height?: SheetHeight;
  /** Last: what only the studio shows — its facts and its Edit, Extend and Delete. */
  children?: ReactNode;
};

/**
 * One direction as a trip (RouteDetail, 4796:30411) on its sheet: its ends (TripEndsCard) on a band
 * at the top, then its body (TripDetail), fetched on its own: "View N more destinations" when other
 * routes leave from where it starts, what it rides, its tiles, its stops.
 */
export function TimelineRouteDetailCard({
  onSwitch,
  switchable,
  wayTo,
  via,
  label,
  loopName,
  onClose,
  sheet,
  dockRef,
  height,
  children,
  ...detail
}: Props) {
  const { routeOrigin, routeDirection } = detail;
  const name = label ?? `${routeOrigin} → ${routeDirection}`;
  return (
    <BottomSheet
      ref={dockRef}
      height={height}
      label={name}
      testId="card"
      onClose={onClose}
      // Docked the map's whole height on the left on a wide screen, as the list is (Figma 4796:33161).
      floats="dock"
      shape={sheet?.shape ?? ROUTE_SHEET_SHAPE}
      closesOnPull={sheet?.closesOnPull}
      // No notch drawn, as Figma draws none (4885:42925); the handle stays for the keyboard.
      handle="hidden"
      header={null}
    >
      {/* The trip's name as its heading, over the cards' own, for a screen reader; nothing is drawn. */}
      <h2 className="sr-only">{name}</h2>
      <div className="isolate flex w-full flex-col items-center">
        <div className="relative z-2 w-full bg-bg-surface px-3 pt-3">
          <TripEndsCard
            routeOrigin={routeOrigin}
            routeDirection={routeDirection}
            via={via}
            loopName={loopName}
            way={wayTo}
            isSwitchable={switchable}
            onSwitch={onSwitch}
          />
        </div>
        <TripDetail {...detail} via={via} />
      </div>
      {children}
    </BottomSheet>
  );
}
