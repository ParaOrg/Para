import type { Hotspot, HotspotKind } from '@/features/routes/model/hotspots';
import { haversine } from '@/shared/utils/geo';

import { kmWords } from '../common/direction-words';

/** What a kind of hotspot is called. */
export const KIND_WORD = { terminal: 'Terminal', hintuan: 'Hintuan' } satisfies Record<
  HotspotKind,
  string
>;

const counted = (count: number, thing: string): string | false =>
  count > 0 && `${count} ${thing}${count === 1 ? '' : 's'}`;

/** What a place is made of: "2 hintuans", "1 terminal, 2 hintuans". */
export function placeSummary(boxes: readonly Hotspot[]): string {
  const terminals = boxes.filter((s) => s.kind === 'terminal').length;
  return [counted(terminals, 'terminal'), counted(boxes.length - terminals, 'hintuan')]
    .filter(Boolean)
    .join(', ');
}

/** Another box of a place, from the one open: "Hintuan · 90 m away". */
export function awayLine(sibling: Hotspot, open: Hotspot): string {
  const metres = haversine(sibling.point.coordinates, open.point.coordinates);
  const tens = Math.max(10, Math.round(metres / 10) * 10);
  return `${KIND_WORD[sibling.kind]} · ${tens < 1000 ? `${tens} m` : kmWords(metres)} away`;
}
