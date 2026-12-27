import { hotspotLabel, normaliseName, type HotspotRow } from '@/features/routes/model/hotspots';
import { placeKey } from '@/features/routes/model/places';

import { placeSummary } from './place-summary';

interface NamedBox {
  name: string;
  informal: string;
}

/**
 * What a box's names as typed make it part of: "Kalayaan has 2 terminals and 1 hintuan. This box
 * joins them." Null where no other box has the name, and where the box, `existing`, was already
 * one of them.
 */
export function sharedPlaceWords(
  { name, informal }: NamedBox,
  hotspots: readonly HotspotRow[],
  existing: HotspotRow | null,
): string | null {
  const key = placeKey({ name: normaliseName(name), informal: normaliseName(informal) || null });
  if (!key || (existing && placeKey(existing) === key)) return null;
  const others = hotspots.filter((s) => s.id !== existing?.id && placeKey(s) === key);
  const [first] = others;
  if (!first) return null;
  const made = placeSummary(others).replace(', ', ' and ');
  return `${hotspotLabel(first)} has ${made}. This box joins ${others.length === 1 ? 'it' : 'them'}.`;
}
