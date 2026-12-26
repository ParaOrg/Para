import { IconButton } from '@/design-system/primitives/icon-button';
import { LOOP_WORD } from '@/features/routes/model/routes';
import { ChevronLeftIcon } from '@/shared/ui/route-icons';

import type { LineStatus } from './line-detail';
import { StatusPill } from './status-pill';

interface RouteInfoHeadingProps {
  /** The heading's id: the form is named by it. */
  id: string;
  /** What stands of the route: the pill at the heading's right. */
  status: LineStatus;
  isEdit: boolean;
  isReturnTrip: boolean;
  isLoop: boolean;
  /** The route's ends are set by the route it belongs to, a return trip's. */
  isRouteLocked: boolean;
  /** Back to the line; absent where the form's foot says it. */
  onBack?: () => void;
}

/**
 * The route sidebar's heading, Route Information, its status, and under it what this save is and
 * what it changes, when it is more than a new route: an edit changes both directions' route facts.
 */
export function RouteInfoHeading({
  id,
  status,
  isEdit,
  isReturnTrip,
  isLoop,
  isRouteLocked,
  onBack,
}: RouteInfoHeadingProps) {
  const title = panelTitle({ isEdit, isReturnTrip, isLoop });
  return (
    <div>
      <div className="flex items-center gap-2">
        {onBack && (
          <IconButton
            variant="plain"
            size="small"
            icon={<ChevronLeftIcon />}
            label="Back to the line"
            tooltip="bottom"
            onClick={onBack}
          />
        )}
        <h2 id={id} className="min-w-0 flex-1 text-xl/7 font-bold text-content-primary">
          Route Information
        </h2>
        <StatusPill status={status} />
      </div>
      {title && (
        <p className="mt-1 text-xs text-content-quaternary">
          {title}
          {isRouteLocked && ' · the ends belong to the route, so both directions share them'}
          {isEdit &&
            " · the ends, via, mode and fare note are the route's: a change here is a change to both directions"}
        </p>
      )}
    </div>
  );
}

/** What this save is, under the heading: an edit, a return trip or an ikot; null for a new route. */
function panelTitle({
  isEdit,
  isReturnTrip,
  isLoop,
}: Pick<RouteInfoHeadingProps, 'isEdit' | 'isReturnTrip' | 'isLoop'>): string | null {
  const loopWord = LOOP_WORD.toLowerCase();
  if (isEdit) return isLoop ? `Update this ${loopWord}` : 'Update this direction';
  if (isReturnTrip) return 'Draw the return trip';
  return isLoop ? `Save this ${loopWord}` : null;
}
