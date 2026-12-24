import type { MapLibreMap, MapLayerMouseEvent, MapStyleImageMissingEvent } from 'maplibre-gl';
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
import type { RecordingPin } from './opened-data';
import { addOpened, removeOpened, setOpened, setRideHighlight } from './opened-layers';
import { addPins, removePins, setPins, setRideNameLit } from './pin-layers';
import { addRecordingImage } from './recording-images';
import type { Contribution, ContributionDetail } from '../data/contributions-read';

/** The room round an opened recording, for its pins and their names. */
const FIT_ROOM_PX = 64;
/** The share of a phone's map under the panel, which stands over its foot. */
const PANEL_SHARE = 0.55;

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
  /** The panel stands beside the map rather than over its foot. */
  isBeside: boolean;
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
    isBeside,
    onOpen,
  }: ContributionLayers,
) {
  useEffect(() => {
    if (!map) return;
    // Under the basemap's names, as Para's own lines are; a basemap switch carries them across.
    const before = firstLayerOfType(map, 'symbol');
    addUploads(map, before);
    addOpened(map, before);
    addPins(map);
    // Each image as a layer first asks for it, and again after a basemap switch drops them all.
    const handleMissing = (event: MapStyleImageMissingEvent) => addRecordingImage(map, event.id);
    map.on('styleimagemissing', handleMissing);
    return () => {
      map.off('styleimagemissing', handleMissing);
      removePins(map);
      removeOpened(map);
      removeUploads(map);
    };
  }, [map]);

  useEffect(() => {
    if (map) setUploads(map, contributions);
  }, [map, contributions]);

  useEffect(() => {
    if (map) showUploads(map, areUploadsShown);
  }, [map, areUploadsShown]);

  const openedId = opened?.id ?? null;
  const drawnId = detail ? openedId : null;
  useEffect(() => {
    if (map) setUploadsLook(map, { strongId: openedId ?? pointedId, drawnId });
  }, [map, openedId, pointedId, drawnId]);

  useEffect(() => {
    if (map) setOpened(map, detail);
  }, [map, detail]);

  useEffect(() => {
    if (map) setPins(map, pins);
  }, [map, pins]);

  useEffect(() => {
    if (!map) return;
    setRideHighlight(map, highlightedPiece);
    setRideNameLit(map, highlightedPiece);
  }, [map, highlightedPiece]);

  const box = opened?.box ?? null;
  useEffect(() => {
    if (!map || !box) return;
    const [west, south, east, north] = box;
    const sw: LngLat = [west, south];
    const ne: LngLat = [east, north];
    const under = isBeside ? 0 : map.getContainer().clientHeight * PANEL_SHARE;
    const padding = {
      top: FIT_ROOM_PX,
      left: FIT_ROOM_PX,
      right: FIT_ROOM_PX,
      bottom: under + FIT_ROOM_PX,
    };
    map.fitBounds([sw, ne], { padding, maxZoom: 16, duration: 0 });
  }, [map, box, isBeside]);

  useEffect(() => {
    if (!map) return;
    const handleClick = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties.id;
      if (typeof id === 'string') onOpen(id);
    };
    const layers = [UPLOADS_LINE, UPLOADS_DOT];
    map.on('click', layers, handleClick);
    return () => {
      map.off('click', layers, handleClick);
    };
  }, [map, onOpen]);
}
