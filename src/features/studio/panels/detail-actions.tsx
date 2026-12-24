import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { isDrawn, isLoop, type DirectionRow } from '@/features/routes/model/routes';

import { RouteLineActions } from './route-line-actions';
import type { useDeleteActions } from './use-delete-actions';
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
  /** An editor who may change the route; else Export alone. */
  isEditable: boolean;
  /** A route that is a draft only: no Extend and no Delete, which work on approved rows. */
  isDraftOnly: boolean;
  onDelete?: ReturnType<typeof useDeleteActions>['onDelete'];
  /** Closes the detail: Edit Route and Extend start a drawing. */
  onClose: () => void;
}

/** The route line detail's actions on the open direction: Edit Route, Extend, Export and ⋮'s Delete. */
export function DetailActions({
  direction,
  saved,
  hotspots,
  draw,
  opening,
  isEditable,
  isDraftOnly,
  onDelete,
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
  return (
    <RouteLineActions
      exporter={exporter}
      onEdit={isEditable ? () => startFromSelected(draw.load) : undefined}
      onExtend={
        // An ikot has no end to go on from (use-follow.ts says so when one is picked); a draft
        // only has no approved line to go on from, and Edit Route extends its drawing.
        isEditable && !isDraftOnly && isDrawn(direction) && !isLoop(direction)
          ? () => startFromSelected(draw.startExtend)
          : undefined
      }
      onDelete={
        isEditable && onDelete && !isDraftOnly
          ? () => {
              if (saved.selected) void onDelete(saved.selected);
            }
          : undefined
      }
    />
  );
}
