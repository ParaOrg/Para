import type { Session } from '@supabase/supabase-js';
import type { ComponentProps } from 'react';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import { directionsAtHotspots } from '@/features/routes/model/directions-at';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import { StudioSearch } from '@/features/studio';

type SearchProps = ComponentProps<typeof StudioSearch>;

interface WorkshopSearchProps extends Pick<
  SearchProps,
  'map' | 'barSlot' | 'isDrawing' | 'onOpenHotspot' | 'onSubjectChanged'
> {
  saved: ReturnType<typeof useSavedRoutes<DirectionRow>>;
  hotspots: ReturnType<typeof useSavedHotspots<HotspotRow>>;
  session: Session | null;
}

/** Place search over the workshop's map, its field in the bar; the Public map has its own. */
export function WorkshopSearch({ saved, hotspots, session, ...rest }: WorkshopSearchProps) {
  return (
    <StudioSearch
      {...rest}
      hotspots={hotspots.hotspots}
      isSignedIn={!!session}
      editorId={session?.user.id}
      directionsAt={directionsAtHotspots(saved.directions, hotspots.links)}
    />
  );
}
