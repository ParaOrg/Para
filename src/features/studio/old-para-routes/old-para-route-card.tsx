import { Button } from '@/design-system/primitives/button';

import { oldParaRouteFacts, oldParaRouteShape } from './old-para-route-facts';
import { OldParaRouteLineStart } from './old-para-route-line-start';
import type { OldParaRoute, OldParaRouteSummary } from './old-para-route-schema';
import { PanelNote } from '../common/panel-note';
import type { RouteLine } from '../osm-routes/seed-points';
import { StartPickerTitle } from '../osm-routes/start-picker-title';

interface OldParaRouteCardProps {
  route: OldParaRouteSummary;
  onStartFromLine: (route: OldParaRoute, part: RouteLine) => void;
  onStartFromEnds: (route: OldParaRouteSummary) => void;
  onBack: () => void;
}

/** What the old app knew of a route's ends, for one with no line. */
function endsWords({ start, end }: OldParaRouteSummary): string {
  if (start && end) return 'No line. Its start is placed and its end marked; draw the rest.';
  if (start) return 'No line, and no end known. Its start is placed; draw the rest.';
  if (end) return 'No line, and no start known. Its end is marked; draw to it.';
  return 'No line, and neither end known: draw it by hand.';
}

/**
 * A chosen old Para route before its drawing starts (Figma 72:1574): its Para ID, mode, whether
 * the old app's reviewers verified it, its shape, then how the drawing will begin.
 */
export function OldParaRouteCard({
  route,
  onStartFromLine,
  onStartFromEnds,
  onBack,
}: OldParaRouteCardProps) {
  return (
    <>
      <StartPickerTitle
        kind={route.mode}
        name={route.name}
        detail={oldParaRouteFacts({ ...route, isVerified: null })}
      />
      <p className="text-sm/5 text-para-text-primary">{oldParaRouteShape(route)}</p>
      <PanelNote tone={route.isVerified ? 'passed' : 'warning'}>
        {route.isVerified
          ? 'Verified by the old app’s reviewers.'
          : 'Never reviewed in the old app.'}{' '}
        Check it on the ground before approving.
      </PanelNote>
      {route.coarse ? (
        <OldParaRouteLineStart paraId={route.paraId} onStart={onStartFromLine} onBack={onBack} />
      ) : (
        <>
          <p className="text-sm/5 text-para-text-primary">{endsWords(route)}</p>
          <div className="grid">
            <Button
              variant="primary"
              label="Start drawing"
              onClick={() => onStartFromEnds(route)}
            />
          </div>
        </>
      )}
    </>
  );
}
