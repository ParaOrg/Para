import { Button } from '@/design-system/primitives/button';

import { ExportButton } from './export-button';
import type { useRouteExport } from './use-route-export';
import { PanelNote } from '../common/panel-note';

interface RouteLineActionsProps {
  /** The route's export, both ways (useRouteExport): what is on its way, a failure. */
  exporter: ReturnType<typeof useRouteExport>;
  /** Edit route; absent where the route can only be looked at. */
  onEdit?: () => void;
  /** Extend, a new route from part of this line; absent on a loop and where it is not published. */
  onExtend?: () => void;
  /** Another editor has it, or whether one does is still being read: neither can be pressed. */
  isHeld?: boolean;
}

/**
 * What can be done with the open route (Figma 50:223): Edit route, Extend and Export; read-only,
 * Export alone. A file on its way and one that failed are said over them, with Try again.
 */
export function RouteLineActions({
  exporter,
  onEdit,
  onExtend,
  isHeld = false,
}: RouteLineActionsProps) {
  const { busyFormat, problem, exportAs, retry } = exporter;
  return (
    <div className="flex w-full flex-col gap-3">
      {busyFormat && <PanelNote tone="busy">Exporting both ways…</PanelNote>}
      {problem && (
        <PanelNote tone="problem" action={{ label: 'Try again', onPress: retry }}>
          {problem}
        </PanelNote>
      )}
      <div className="flex w-full items-center gap-2 *:data-button:flex-1">
        {onEdit && (
          <Button variant="primary" label="Edit route" disabled={isHeld} onClick={onEdit} />
        )}
        {onExtend && (
          <Button
            variant="secondary"
            label="Extend"
            title="Start a new route from part of this line"
            disabled={isHeld}
            onClick={onExtend}
          />
        )}
        <ExportButton
          isBusy={busyFormat !== null}
          isWide={!onEdit}
          onExport={(format) => void exportAs(format)}
        />
      </div>
    </div>
  );
}
