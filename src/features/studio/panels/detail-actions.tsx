import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { isDrawn, isLoop, type DirectionRow } from '@/features/routes/model/routes';

import { RouteLineActions } from './route-line-actions';
import { useRouteExport } from './use-route-export';
import type { Drawing } from '../drawing/use-drawing';
import type { useFollow } from '../drawing/use-follow';

interface DetailActionsProps {
  direction: DirectionRow;
  saved: { directions: readonly DirectionRow[] } & Pick<
    ReturnType<typeof useSavedRoutes<DirectionRow>>,
    'selected'
  >;
  hotspots: Pick<ReturnType<typeof useSavedHotspots<HotspotRow>>, 'hotspots' | 'hotspotsAlong'>;
  draw: Pick<Drawing, 'load' | 'startExtend'>;
  opening: ReturnType<typeof useFollow>['opening'];
  /** A signed-in editor; else Export alone. */
  canEdit: boolean;
  /** Another editor has the route: Edit route stands, and cannot be pressed. */
  isHeld: boolean;
  /** A route that is a draft only: no Extend, which works on approved rows. */
  isDraftOnly: boolean;
  /** Closes the panel: Edit route and Extend start a drawing. */
  onClose: () => void;
}

/** The route panel's actions on the open direction: Edit route, Extend and Export. */
export function DetailActions({
  direction,
  saved,
  hotspots,
  draw,
  opening,
  canEdit,
  isHeld,
  isDraftOnly,
  onClose,
}: DetailActionsProps) {
  const exporter = useRouteExport({
    directions: saved.directions.filter((v) => v.routeId === direction.routeId),
    hotspots: hotspots.hotspots,
    hotspotsAlong: hotspots.hotspotsAlong,
  });
  const startFromSelected = (start: typeof draw.load) => {
    const v = saved.selected;
    if (!v) return;
    onClose();
    void opening(v, start, start === draw.load ? { isToEdit: true } : undefined);
  };
  // An ikot has no end to go on from (use-follow.ts says so when one is picked); a draft only has
  // no approved line to go on from, and Edit route extends its drawing.
  const canExtend = canEdit && !isHeld && !isDraftOnly && isDrawn(direction) && !isLoop(direction);
  return (
    <>
      <RouteLineActions
        exporter={exporter}
        isHeld={isHeld}
        onEdit={canEdit ? () => startFromSelected(draw.load) : undefined}
        onExtend={canExtend ? () => startFromSelected(draw.startExtend) : undefined}
      />
      {canEdit && isDraftOnly && (
        <p className="text-sm/5 text-para-text-secondary">
          Extend and Delete come after it is published.
        </p>
      )}
    </>
  );
}
