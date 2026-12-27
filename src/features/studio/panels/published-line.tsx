import type { MapLibreMap } from 'maplibre-gl';
import { useMemo } from 'react';

import { BusIcon } from '@/shared/ui/route-icons';
import type { LngLat } from '@/shared/utils/geo';

import { farthestFrom } from './lines-apart';
import { EditIcon } from './route-line-icons';
import { PanelNote } from '../common/panel-note';
import { usePublishedLineQuery } from '../data/use-published-line-query';
import { LineTag } from '../drawing/line-tag';
import { usePublishedLineLayer } from '../drawing/use-published-line-layer';

interface PublishedLineProps {
  map: MapLibreMap;
  directionId: string;
  /** The editor's draft, which the map draws already. */
  line: readonly LngLat[];
}

/**
 * The line another editor published since this draft began, on the map beside the draft's, so that
 * one can be chosen (the studio's Figma, E7). In the panel it speaks only when it can't be read, or
 * for whoever can't see the map.
 */
export function PublishedLine({ map, directionId, line }: PublishedLineProps) {
  const { data, error, refetch } = usePublishedLineQuery(directionId);
  if (error)
    return (
      <PanelNote tone="warning" action={{ label: 'Try again', onPress: () => void refetch() }}>
        Couldn’t read the published line, so the map shows only yours.
      </PanelNote>
    );
  if (!data) return null;
  return <LinesOnMap map={map} published={data.coordinates} line={line} />;
}

interface LinesOnMapProps extends Omit<PublishedLineProps, 'directionId'> {
  published: LngLat[];
}

function LinesOnMap({ map, published, line }: LinesOnMapProps) {
  usePublishedLineLayer(map, published);
  const publishedAt = useMemo(() => farthestFrom(published, line), [published, line]);
  const draftAt = useMemo(() => farthestFrom(line, published), [published, line]);
  const isSame = !publishedAt && !draftAt;
  return (
    <>
      <p role="status" className="sr-only">
        {isSame
          ? 'The published line runs where yours does.'
          : 'The map shows the published line beside yours.'}
      </p>
      {publishedAt && (
        <LineTag map={map} at={publishedAt} look="published" icon={<BusIcon />}>
          Published now
        </LineTag>
      )}
      {draftAt && (
        <LineTag map={map} at={draftAt} look="draft" icon={<EditIcon />}>
          Your draft
        </LineTag>
      )}
    </>
  );
}
