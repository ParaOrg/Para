import type { Session } from '@supabase/supabase-js';
import type { Ref } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import { hotspotCount } from '@/features/routes/model/places';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  AccountMenu,
  getSupabase,
  goToStudioAddress,
  mapAddress,
  type SwitchOption,
  type useAuthFlow,
  type useStudioMap,
} from '@/features/studio';

import { StudioTopBar } from './studio-top-bar';

interface WorkshopBarProps {
  session: Session | null;
  auth: ReturnType<typeof useAuthFlow>;
  directions: readonly DirectionRow[];
  hotspots: readonly HotspotRow[];
  /** The map shown, whether the OSM routes page stands over it, and the switch's choice. */
  studioView: ReturnType<typeof useStudioMap>;
  /** Where the place search draws its field (StudioTopBar). */
  searchSlotRef: Ref<HTMLDivElement>;
  /** A sheet is open over the map: the search is out of reach, as the map is. */
  isSearchInert: boolean;
}

/**
 * The workshop's Studio bar: the view it shows, and the account with what is saved. On the OSM
 * routes page the switch shows OSM routes, and a map chosen there leaves the page for it.
 */
export function WorkshopBar({
  session,
  auth,
  directions,
  hotspots,
  studioView,
  searchSlotRef,
  isSearchInert,
}: WorkshopBarProps) {
  const { studioMap, isCovered, chooseSwitchOption } = studioView;
  // Routes, not directions: a route is two rows, one of them perhaps an empty slot, so counting
  // rows would read five routes as "10 routes".
  const routeCount = new Set(directions.map((direction) => direction.routeId)).size;
  const handleChange = (option: SwitchOption) => {
    if (!isCovered) chooseSwitchOption(option);
    else if (option !== 'osm-routes') goToStudioAddress(mapAddress(option));
  };

  return (
    <StudioTopBar
      value={isCovered ? 'osm-routes' : studioMap}
      onChange={handleChange}
      searchSlotRef={searchSlotRef}
      isSearchInert={isSearchInert}
      account={
        <AccountMenu
          email={session ? (session.user.email ?? '') : null}
          routes={routeCount}
          hotspots={hotspots.length > 0 ? hotspotCount(hotspots) : 0}
          onSignIn={auth.openSignIn}
          onChangePassword={auth.openPasswordChange}
          onOpenSettings={auth.openSettings}
          onSignOut={() => void getSupabase()?.auth.signOut()}
        />
      }
    />
  );
}
