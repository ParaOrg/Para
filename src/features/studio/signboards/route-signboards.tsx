import type { MapLibreMap } from 'maplibre-gl';
import { useState, type ReactNode } from 'react';

import type { DirectionRow } from '@/features/routes/model/routes';

import { RefusedSwitch } from './refused-switch';
import { SignboardMark } from './signboard-mark';
import { boxToPointAt } from './signboard-places';
import { SignboardSwitches } from './signboard-switches';
import { SignboardsNotice } from './signboards-notice';
import { useDirectionSignboards, type MapHotspots } from './use-direction-signboards';
import type { SignboardLibraryDoor } from './use-signboard-library';
import { shownToOn } from './way-switch';
import type { Signboard } from '../data/signboard-library-read';
import { signboardUrl } from '../data/signboards';

interface RouteSignboardsProps extends MapHotspots {
  /** The way on show, of a route this editor may change. */
  direction: DirectionRow;
  directions: readonly DirectionRow[];
  library: SignboardLibraryDoor;
  /** Where a signboard pointed at shows over its hotspot; none where a card covers the map. */
  map?: MapLibreMap | null;
  /** What stands here where the database has no library yet. */
  fallback: ReactNode;
  /** The room round the boards, where the card leaves it to them; `fallback` brings its own. */
  className?: string;
}

/**
 * The signboards of the way on show, for an editor (SignboardSwitches): on, offered, or being
 * read, when nothing can be switched.
 */
export function RouteSignboards({
  direction,
  directions,
  hotspots,
  hotspotsAlong,
  library,
  map = null,
  fallback,
  className,
}: RouteSignboardsProps) {
  const boards = useDirectionSignboards(direction, { hotspots, hotspotsAlong }, library);
  const [pointed, setPointed] = useState<Signboard | null>(null);
  if (boards.status === 'no-library') return fallback;
  if (boards.status !== 'ready')
    return (
      <div className={className}>
        <SignboardsNotice
          listed={(direction.signboards ?? []).map(signboardUrl)}
          onRetry={boards.status === 'failed' ? boards.retry : undefined}
          refused={<RefusedSwitch refusal={library.refusal} directionId={direction.id} />}
        />
      </div>
    );
  const box = pointed && boxToPointAt(pointed, boards.passed, hotspots);
  return (
    <div className={className}>
      <SignboardSwitches
        boards={boards}
        hotspots={hotspots}
        shownTo={shownToOn(direction, directions)}
        onOpenLibrary={library.openAll}
        onAdd={library.openNew}
        onPoint={setPointed}
      />
      {map && pointed && box && (
        <SignboardMark key={pointed.id} map={map} hotspot={box} src={pointed.src} look="pointed" />
      )}
    </div>
  );
}
