import type { MapLibreMap } from 'maplibre-gl';

import { FRAMED_SHARE, type Snap } from '@/shared/ui/sheet-gesture';

import { MapControlsDock } from './map-controls-dock';
import { OverviewPill } from './overview-pill';
import { ListFilter, type FilteredList } from '../cards/list-filter';
import { ListTopBar } from '../cards/list-top-bar';
import { listWay } from '../cards/list-way';
import { ViceVersaButton } from '../cards/vice-versa-button';
import type { ModePicks } from '../model/mode-filter';

interface MapSheetControlsProps {
  map: MapLibreMap | null;
  /** The Overview button's camera (useOverview). */
  overview: { isShown: boolean; go: () => void };
  /** The route list's routes as useSavedRoutes keeps them, while the list is the card on show. */
  list: FilteredList | null;
  /** The cards float (useMapFloats): the filter stands in this row, not over locate-me. */
  floats: boolean;
  /** Vice Versa: every route listed the other way round. */
  onFlip: () => void;
  /** The sheets' shared height (useCardStack): the bar's ⌄ sets the list at the middle. */
  onSnap: (snap: Snap) => void;
  /** The modes picked in the filter the sliders open. */
  onFilter: (picks: ModePicks) => void;
  /** Where the controls stand (MapControlsDock's): right of the ⓘ, or at the top left. */
  place?: { isBesideCredits: boolean; isAtTopLeft: boolean };
}

/**
 * The public map's controls on the map for the card on show (4885:41761; wide, 4886:47571): the
 * route list's Vice Versa, its Overview (its drawing alone, the owner's Q4) and its filter, and a
 * trip's Overview, which shows wherever the camera is off what is framed. On a phone, a column at
 * the map's bottom left, Vice Versa lowest and the Overview over it; the filter stands over
 * locate-me (ListFilter, in its column). Where the card floats, a row at the map's top: Vice Versa
 * over the Overview, the filter right of them. Vice Versa is not there when only loops are listed:
 * they have no way back.
 */
export function MapSheetControls({
  map,
  overview,
  list,
  floats,
  onFlip,
  onSnap,
  onFilter,
  place,
}: MapSheetControlsProps) {
  const way = list && listWay(list.candidates, list.back, list.listing, list.modePicks, list.near);
  return (
    <>
      {list && way && (
        <ListTopBar
          way={way.way === null ? null : { ...way, way: way.way }}
          isBack={list.back}
          onFlip={onFlip}
          onMiddle={() => onSnap(FRAMED_SHARE)}
        />
      )}
      <MapControlsDock {...place}>
        <div className="flex flex-col-reverse items-start gap-3 @float:flex-col">
          {list && way && way.way !== null && (
            <ViceVersaButton
              way={way.way}
              wayTo={way.wayTo}
              isSwitchable={way.isSwitchable}
              isBack={list.back}
              onSwitch={onFlip}
            />
          )}
          <OverviewPill isShown={overview.isShown} go={overview.go} map={map} isIconOnly={!!list} />
        </div>
        {list && floats && <ListFilter list={list} onFilter={onFilter} tooltip="top" />}
      </MapControlsDock>
    </>
  );
}
