import { useState, type ComponentProps } from 'react';

import { Button } from '@/design-system/primitives/button';
import { listWay } from '@/features/routes/cards/list-way';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { passesModePicks } from '@/features/routes/model/mode-filter';
import type { DirectionRow as Direction } from '@/features/routes/model/routes';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { DirectionRow } from './direction-row';
import { HotspotRows } from './hotspot-rows';
import { routeListLine } from './panel-small-words';
import { RouteListEmpty } from './route-list-empty';
import { RouteListWay } from './route-list-way';
import { goingWords, listedDirections, listTitle, vehiclesIn } from './route-list-words';
import { rowLight } from './row-light';
import { VehicleChips } from './vehicle-chips';
import { ReadingSheet } from '../common/reading-sheet';

/** How many routes show before "Show more". */
const FIRST_ROWS = 6;

type Saved = ReturnType<typeof useSavedRoutes<Direction>>;

interface RouteListProps {
  saved: Pick<
    Saved,
    | 'candidates'
    | 'back'
    | 'way'
    | 'listing'
    | 'modePicks'
    | 'highlightCard'
    | 'loading'
    | 'error'
    | 'reload'
  >;
  hotspots: Pick<
    ReturnType<typeof useSavedHotspots<HotspotRow>>,
    'candidates' | 'hotspots' | 'hotspotsAlong'
  >;
  height?: SheetHeight;
  /** Kept behind the trip picked from it, for the way back. */
  hidden?: boolean;
  onFlip: () => void;
  onPicks: ComponentProps<typeof VehicleChips>['onPicks'];
  onRoute: (direction: Direction) => void;
  onHotspot: (hotspot: HotspotRow) => void;
  onClose: () => void;
}

/**
 * The routes on the road tapped (Figma F1, 50:8), the hotspots under the tap first: each a row that
 * opens it, its line lit while pointed at, and the vehicles to narrow the list and the map to.
 */
export function RouteList({
  saved,
  hotspots,
  height,
  hidden,
  onFlip,
  onPicks,
  onRoute,
  onHotspot,
  onClose,
}: RouteListProps) {
  const { candidates, back, way, listing, modePicks, highlightCard } = saved;
  const [isWhole, setIsWhole] = useState(false);
  const all = listedDirections({ routes: candidates, back, listing, way });
  const picked = candidates.filter((v) => passesModePicks(v, modePicks));
  const listed = listedDirections({ routes: picked, back, listing, way });
  const shown = isWhole ? listed : listed.slice(0, FIRST_ROWS);
  const turning = listWay(candidates, back, listing, modePicks, way);
  const title = listTitle(listed.length || all.length, hotspots.candidates.length, listing);
  const going = goingWords(listed);

  const point = (v: Direction) => highlightCard(rowLight(v));
  const letGo = () => highlightCard(null);
  const handleRoute = (v: Direction) => {
    letGo();
    onRoute(v);
  };

  return (
    <ReadingSheet
      testId="chooser"
      label={title}
      title={title}
      smallLine={routeListLine({ going, isLoading: saved.loading, hasFailed: !!saved.error })}
      backLabel="Close"
      onBack={onClose}
      hidden={hidden}
      height={height}
    >
      {all.length > 0 && (
        <div className="-mt-3 flex flex-col gap-3 @float:-mt-5">
          <RouteListWay
            going={going}
            wayTo={turning.way && turning.wayTo}
            isSwitchable={turning.isSwitchable}
            isBack={back}
            onFlip={onFlip}
          />
          <VehicleChips
            total={all.length}
            vehicles={vehiclesIn(all, modePicks)}
            picks={modePicks}
            onPicks={onPicks}
          />
        </div>
      )}
      <ul className="flex flex-col gap-1 empty:hidden">
        <HotspotRows hotspots={hotspots.candidates} onHotspot={onHotspot} />
        {shown.map((v) => (
          <li key={v.id}>
            <DirectionRow
              data-testid="chooser-item"
              direction={v}
              hotspots={hotspots}
              onPointerEnter={(event) => event.pointerType === 'mouse' && point(v)}
              onPointerLeave={letGo}
              onFocus={(event) => event.target.matches(':focus-visible') && point(v)}
              onBlur={letGo}
              onClick={() => handleRoute(v)}
            />
          </li>
        ))}
      </ul>
      {listed.length === 0 && (
        <RouteListEmpty
          hasOthers={all.length > 0}
          isLoading={saved.loading}
          hasFailed={!!saved.error}
          picks={modePicks}
          onPicks={onPicks}
          onRetry={() => void saved.reload()}
        />
      )}
      {listed.length > shown.length && (
        <Button
          variant="plain"
          label={`Show ${listed.length - shown.length} more`}
          onClick={() => setIsWhole(true)}
        />
      )}
    </ReadingSheet>
  );
}
