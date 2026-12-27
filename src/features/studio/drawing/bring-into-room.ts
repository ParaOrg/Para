import type { MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

/** Brings a point of the map to the middle of `room`, a box over the map, when it is outside it. */
export function bringIntoRoom(map: MapLibreMap, at: LngLat, room: HTMLElement): void {
  const onMap = map.project(at);
  const mapBox = map.getContainer().getBoundingClientRect();
  const box = room.getBoundingClientRect();
  const [left, top] = [box.left - mapBox.left, box.top - mapBox.top];
  const isInRoom =
    onMap.x >= left && onMap.x <= left + box.width && onMap.y >= top && onMap.y <= top + box.height;
  if (isInRoom) return;
  map.easeTo({
    center: at,
    offset: [left + box.width / 2 - mapBox.width / 2, top + box.height / 2 - mapBox.height / 2],
  });
}
