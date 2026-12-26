import type { MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import { useEffect } from 'react';

import { firstLayerOfType } from '@/features/routes/map/layers';
import type { LngLat } from '@/shared/utils/geo';

import {
  UPLOADS_DOT,
  UPLOADS_LINE,
  addUploads,
  removeUploads,
  setUploads,
  setUploadsLook,
  showUploads,
} from './contribution-layers';
import { fitRoom, type PanelPlace } from './fit-room';
import { drawOnEachStyle, onceStyled } from './on-style';
import type { RecordingPin } from './opened-data';
import { addOpened, removeOpened, setOpened, setRideHighlight } from './opened-layers';
import { imagesOf } from './pin-images';
import { addPins, removePins, setPins, setRideNameLit } from './pin-layers';
import { keyAt } from './place-layers';
import { addRecordingImages, FIXED_IMAGES } from './recording-images';
import { setOwnOverview } from '../common/own-overview';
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
  /** What of the map the panel and the strip leave clear, for an opened recording to be fitted in. */
  panel: PanelPlace;
  isStripAtFoot: boolean;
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
    panel,
    isStripAtFoot,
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
    if (map) return drawOnEachStyle(map, () => setOpened(map, detail));
  }, [map, detail]);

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

  // By its numbers: the list read again can give the same box as another array, and the map would
  // go back to the recording from wherever the editor had moved it.
  const [west, south, east, north] = opened?.box ?? [];
  useEffect(() => {
    if (!map || openedId === null) return;
    if (west === undefined || south === undefined || east === undefined || north === undefined)
      return;
    const sw: LngLat = [west, south];
    const ne: LngLat = [east, north];
    const fit = (duration: number) => {
      const padding = fitRoom(panel, map.getContainer().clientHeight, isStripAtFoot);
      map.fitBounds([sw, ne], { padding, maxZoom: 16, duration });
    };
    fit(0);
    // The map's Overview tool takes the camera back to it.
    return setOwnOverview(() => fit(700));
  }, [map, openedId, west, south, east, north, panel, isStripAtFoot]);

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
