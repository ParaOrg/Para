import { useState, type ComponentProps } from 'react';

import { Button } from '@/design-system/primitives/button';
import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { listWay } from '@/features/routes/cards/list-way';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { liveryOf } from '@/features/routes/model/liveries';
import { NO_PICKS, passesModePicks } from '@/features/routes/model/mode-filter';
import { directionEnds, type DirectionRow as Direction } from '@/features/routes/model/routes';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { DirectionRow } from './direction-row';
import { HotspotRows } from './hotspot-rows';
import { RouteListLoading } from './route-list-loading';
import { RouteListWay } from './route-list-way';
import { goingWords, listedDirections, listTitle, noneWords, vehiclesIn } from './route-list-words';
import { VehicleChips } from './vehicle-chips';
import { PanelEmpty } from '../common/panel-empty';
import { ReadingSheet } from '../common/reading-sheet';
import { SearchIcon } from '../osm-routes/osm-table-icons';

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
 * The routes on the road tapped (Figma F1, 50:8): each a row that opens it, its line lit alone
 * while it is pointed at, and the vehicles to narrow the list and the map to. The hotspots under
 * the tap come first.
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

  const point = (v: Direction) =>
    highlightCard({
      where: 'list',
      card: v.id,
      from: directionEnds(v).from,
      ids: [v.id],
      livery: liveryOf(v),
    });
  const letGo = () => highlightCard(null);

  return (
    <ReadingSheet
      testId="chooser"
      label={title}
      title={title}
      backLabel="Close"
      onBack={onClose}
      hidden={hidden}
      height={height}
    >
      {all.length > 0 && (
        <div className="-mt-3 flex flex-col gap-3 @float:-mt-5">
          <RouteListWay
            going={goingWords(listed)}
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
      <ul className="-mx-2 flex flex-col gap-1 empty:hidden">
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
              onClick={() => {
                letGo();
                onRoute(v);
              }}
            />
          </li>
        ))}
      </ul>
      {all.length === 0 && saved.loading && <RouteListLoading />}
      {all.length === 0 && saved.error && (
        <PanelEmpty
          tone="danger"
          icon={<AlertCircleIcon />}
          title="Routes didn’t load"
          detail="Check your connection and try again."
          action={{ label: 'Try again', onPress: () => void saved.reload() }}
        />
      )}
      {all.length > 0 && listed.length === 0 && (
        <PanelEmpty
          icon={<SearchIcon />}
          title={noneWords(modePicks)}
          detail="Other vehicles do pass here."
          action={{ label: 'Show all routes', onPress: () => onPicks(NO_PICKS) }}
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
