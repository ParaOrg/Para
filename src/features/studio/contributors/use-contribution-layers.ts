import type { MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import { useEffect } from 'react';

import { firstLayerOfType } from '@/features/routes/map/layers';
import { drawOnEachStyle, onceStyled } from '@/features/routes/map/on-style';

import {
  UPLOADS_DOT,
  UPLOADS_LINE,
  addUploads,
  removeUploads,
  setUploads,
  setUploadsLook,
  showUploads,
} from './contribution-layers';
import type { RecordingPin } from './opened-data';
import { addOpened, removeOpened, setOpened, setRideHighlight } from './opened-layers';
import { imagesOf } from './pin-images';
import { addPins, removePins, setPins, setRideNameLit } from './pin-layers';
import { keyAt } from './place-layers';
import { gapsOf } from './recording-gaps';
import { addRecordingImages, FIXED_IMAGES } from './recording-images';
import { useFitOpened } from './use-fit-opened';
import type { PanelPlace } from './use-panel-place';
import type { Contribution, ContributionDetail } from '../data/contributions-read';

interface ContributionLayers {
  /** The recordings listed: the map draws exactly these. */
  contributions: readonly Contribution[];
  areUploadsShown: boolean;
  /** The recording whose row is pointed at or focused; null for none. */
  pointedId: string | null;
  opened: Contribution | null;
  /** The opened recording's trail; null while it is read, or when it may not be. */
  detail: ContributionDetail | null;
  /** The pins to draw: the opened recording's, or the listed ones' asked for. */
  pins: readonly RecordingPin[];
  /** The opened recording's ride whose row is pointed at or focused, by its trail part. */
  highlightedPiece: number | null;
  /** Where the panel and the strip stand, for an opened recording to be fitted clear of them. */
  place: PanelPlace;
  onOpen: (id: string) => void;
}

/**
 * The recordings on the studio's map while the Contributors map is open: the list's pale, the one
 * pointed at strong, and the opened one with its whole line and its pins. A tap on a line or a dot
 * opens that recording, as its row in the list does.
 */
export function useContributionLayers(
  map: MapLibreMap | null,
  {
    contributions,
    areUploadsShown,
    pointedId,
    opened,
    detail,
    pins,
    highlightedPiece,
    place,
    onOpen,
  }: ContributionLayers,
) {
  // First, so that on each style what the effects under it set is set on layers added afresh.
  useEffect(() => {
    if (!map) return;
    const remove = () => {
      removePins(map);
      removeOpened(map);
      removeUploads(map);
    };
    const stop = drawOnEachStyle(map, () => {
      remove();
      // Under the basemap's names, as Para's own lines are.
      const before = firstLayerOfType(map, 'symbol');
      addUploads(map, before);
      addOpened(map, before);
      addPins(map);
    });
    return () => {
      stop();
      onceStyled(map, remove);
    };
  }, [map]);

  useEffect(() => {
    if (map) return drawOnEachStyle(map, () => setUploads(map, contributions));
  }, [map, contributions]);

  useEffect(() => {
    if (map) return drawOnEachStyle(map, () => showUploads(map, areUploadsShown));
  }, [map, areUploadsShown]);

  const openedId = opened?.id ?? null;
  const drawnId = detail ? openedId : null;
  useEffect(() => {
    if (!map) return;
    const look = { strongId: openedId ?? pointedId, drawnId };
    return drawOnEachStyle(map, () => setUploadsLook(map, look));
  }, [map, openedId, pointedId, drawnId]);

  useEffect(() => {
    if (!map) return;
    const gaps = opened && detail ? gapsOf(opened, detail.trail) : [];
    return drawOnEachStyle(map, () => setOpened(map, detail, gaps));
  }, [map, opened, detail]);

  useEffect(() => {
    if (!map) return;
    return drawOnEachStyle(map, () => {
      addRecordingImages(map, [...FIXED_IMAGES, ...imagesOf(pins)]);
      setPins(map, pins);
    });
  }, [map, pins]);

  useEffect(() => {
    if (!map) return;
    return drawOnEachStyle(map, () => {
      setRideHighlight(map, highlightedPiece);
      setRideNameLit(map, highlightedPiece);
    });
  }, [map, highlightedPiece]);

  useFitOpened({ map, opened, place });

  useEffect(() => {
    if (!map) return;
    const handleClick = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties.id;
      // A press on a pin is the pin's, whatever line runs under it.
      if (typeof id === 'string' && !keyAt(map, event.point)) onOpen(id);
    };
    const layers = [UPLOADS_LINE, UPLOADS_DOT];
    map.on('click', layers, handleClick);
    return () => {
      map.off('click', layers, handleClick);
    };
  }, [map, onOpen]);
}
