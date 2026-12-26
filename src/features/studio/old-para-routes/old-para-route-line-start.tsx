import type { OldParaRoute } from './old-para-route-schema';
import { useOldParaRouteQuery } from './use-old-para-route-query';
import { PanelNote } from '../common/panel-note';
import { gapsText } from '../osm-routes/osm-route-words';
import type { RouteLine } from '../osm-routes/seed-points';
import { StartDrawingButtons } from '../osm-routes/start-drawing-buttons';
import { StartReadFailed } from '../osm-routes/start-read-failed';

interface OldParaRouteLineStartProps {
  paraId: string;
  onStart: (route: OldParaRoute, part: RouteLine) => void;
  onBack: () => void;
}

/** The buttons that start a drawing from an old Para route's line, once its file is read. */
export function OldParaRouteLineStart({ paraId, onStart, onBack }: OldParaRouteLineStartProps) {
  const read = useOldParaRouteQuery(paraId);
  if (read.status === 'pending') return <PanelNote tone="busy">Reading {paraId}’s line…</PanelNote>;
  if (read.status === 'error')
    return (
      <StartReadFailed onRetry={() => void read.refetch()} onBack={onBack}>
        {`${paraId}’s line didn’t load.`}
      </StartReadFailed>
    );
  const { gaps } = read.data;
  return (
    <>
      {gaps.length > 0 && (
        <p className="text-sm/5 text-para-text-primary">
          {gapsText(gaps.length)} in its line, for the router to bridge.
        </p>
      )}
      <StartDrawingButtons route={read.data} onStart={onStart} />
    </>
  );
}
