import { formatDay } from './osm-dates';
import { MODE_LABELS } from './osm-route-modes';
import type { OsmRoute, OsmRouteSummary } from './osm-route-schema';
import { gapsText, gapWidths, osmRouteName } from './osm-route-words';
import type { RouteLine } from './seed-points';
import { StartDrawingButtons } from './start-drawing-buttons';
import { StartPickerTitle } from './start-picker-title';
import { StartReadFailed } from './start-read-failed';
import { useOsmRouteQuery } from './use-osm-route-query';
import { PanelNote } from '../common/panel-note';

/** A route with more gaps than this, or one wider than TOO_WIDE_M, is better traced by hand. */
const MANY_GAPS = 3;
const TOO_WIDE_M = 500;

interface OsmRouteCardProps {
  /** The chosen route as the index has it, said while its own file is read. */
  summary: OsmRouteSummary;
  onStart: (route: OsmRoute, part: RouteLine) => void;
  onBack: () => void;
}

/** "8 stops · 1 gap of 40 m", and that it was clipped, if it was. */
function lineFacts({ stops, gaps, isClipped }: OsmRoute): string {
  return [
    `${stops.length} ${stops.length === 1 ? 'stop' : 'stops'}`,
    gaps.length === 0 ? 'No gaps' : `${gapsText(gaps.length)} of ${gapWidths(gaps)}`,
    isClipped && 'clipped to the map’s area',
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * A chosen OSM route before its drawing starts (Figma 72:531): what it is and where it comes from
 * (its relation, version, last edit and the mapper's own source tags), so the editor knows what
 * they start from.
 */
export function OsmRouteCard({ summary, onStart, onBack }: OsmRouteCardProps) {
  const { id, kind, ref, network, operator } = summary;
  const read = useOsmRouteQuery(id);
  return (
    <>
      <StartPickerTitle
        kind={kind}
        name={osmRouteName(summary)}
        detail={[MODE_LABELS[kind], ref, network, operator].filter(Boolean).join(' · ')}
      />
      {read.status === 'pending' && <PanelNote tone="busy">Reading relation {id}…</PanelNote>}
      {read.status === 'error' && (
        <StartReadFailed onRetry={() => void read.refetch()} onBack={onBack}>
          {`Relation ${id} didn’t load.`}
        </StartReadFailed>
      )}
      {read.data && <OsmRouteStart route={read.data} onStart={onStart} />}
    </>
  );
}

interface OsmRouteStartProps {
  route: OsmRoute;
  onStart: (route: OsmRoute, part: RouteLine) => void;
}

/** The rest of the card, once the route's file is read: its provenance, and the ways to start. */
function OsmRouteStart({ route, onStart }: OsmRouteStartProps) {
  const isTooBroken =
    route.gaps.length > MANY_GAPS || route.gaps.some(({ metres }) => metres > TOO_WIDE_M);
  return (
    <>
      <div className="flex flex-col gap-1 text-sm/5 wrap-anywhere text-para-text-primary">
        <p>
          <a
            href={`https://www.openstreetmap.org/relation/${route.id}/history`}
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            Relation {route.id}
          </a>
          , version {route.version}, last edited {formatDay(route.lastEdit)}
        </p>
        <p>{lineFacts(route)}</p>
        {Object.entries(route.provenance).map(([key, value]) => (
          <p key={key} className="text-xs/4 text-para-text-secondary">
            {key}: {value}
          </p>
        ))}
      </div>
      <p className="text-sm/5 text-para-text-secondary">
        Hand-mapped by OSM volunteers. Check it on the ground before approving.
      </p>
      {isTooBroken && (
        <PanelNote tone="warning">
          Too broken to seed well: tracing by hand may be quicker.
        </PanelNote>
      )}
      <StartDrawingButtons route={route} isDiscouraged={isTooBroken} onStart={onStart} />
    </>
  );
}
