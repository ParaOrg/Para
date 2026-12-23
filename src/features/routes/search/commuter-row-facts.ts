import { areaWordsAt, kindAndArea, kindWords } from './area-words';
import type { CommuterResult } from './commuter-groups';
import { routeDetail } from './route-search';
import type { SearchIconKind, SearchRowFacts } from './search-row-facts-type';
import { areaDetail, boxToOpen } from './search-rows';
import type { Spot } from './spot-source';
import type { Hotspot } from '../model/hotspots';
import { FERRY_LINES } from '../model/routes';
import type { Area } from '../published/area-file-schema';
import type { Landmark } from '../published/landmark-file-schema';

/** What a street's row says when its file names no barangay or city: its kind alone. */
const STREET = 'Street';

/** A Para box's glyph: its ferry or station's, else its terminal's or hintuan's. */
export function boxIcon(box: Hotspot): SearchIconKind {
  if (FERRY_LINES.some((line) => line === box.line)) return 'ferry';
  return box.line ? 'station' : box.kind;
}

function landmarkIcon({ kind }: Landmark): SearchIconKind {
  return kind === 'barangay' || kind === 'street' || kind === 'station' ? kind : 'place';
}

/** A barangay's own name is its row's label, so its words are the city alone. */
function landmarkDetail({ kind, point }: Landmark, kindWord: string, areas: readonly Area[]) {
  const words = areaWordsAt(point, areas);
  if (kind !== 'barangay') return kindAndArea(kindWord, words);
  return words?.city ? `${kindWord} · ${words.city}` : kindWord;
}

/** A street's words come from its own file, which knows its barangay better than a box does. */
const streetDetail = ({ detail }: Spot): string =>
  detail.startsWith(STREET) ? detail : `${STREET} · ${detail}`;

/**
 * A commuter's result as its row says it (Figma frame 3): its name, and "kind · area" under it,
 * the kind alone until the area index is read. No line badge: the words say the line. A route's
 * icon is its vehicle's, drawn by its row (CommuterResultGroup).
 */
export function commuterRowFacts(result: CommuterResult, areas: readonly Area[]): SearchRowFacts {
  const plain = { line: null, note: null };
  if (result.type === 'route')
    return {
      ...plain,
      icon: 'street',
      label: result.match.name,
      detail: routeDetail(result.match),
    };
  if (result.type === 'place') {
    const box = boxToOpen(result.match);
    const detail = kindAndArea(kindWords(result), areaWordsAt(box.point.coordinates, areas));
    return { ...plain, icon: boxIcon(box), label: result.match.place.label, detail };
  }
  if (result.type === 'area') {
    const icon = result.match.area.kind === 'barangay' ? 'barangay' : 'city';
    return { ...plain, icon, label: result.match.label, detail: areaDetail(result.match) };
  }
  if (result.type === 'spot') {
    const { spot } = result.match;
    return { ...plain, icon: 'street', label: spot.label, detail: streetDetail(spot) };
  }
  const { landmark } = result.match;
  const detail = landmarkDetail(landmark, kindWords(result), areas);
  return { ...plain, icon: landmarkIcon(landmark), label: landmark.name, detail };
}
